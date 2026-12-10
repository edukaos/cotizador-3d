"""Quirón Granja: one-printer, read-only LAN pilot. Python 3.10+."""
import getpass
import hashlib
import hmac
import ipaddress
import json
import re
import secrets
import socket
import ssl
import struct
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ORIGIN = 'https://cotizador.quiron3d.com'
ROOT = Path(__file__).resolve().parent / 'panel'
LOCAL = '127.0.0.1:8765'
STATES = dict(IDLE='Disponible', INIT='Preparando', PREPARE='Preparando',
              RUNNING='Imprimiendo', PAUSE='En pausa', FINISH='Impresión terminada',
              FAILED='Impresión fallida', SLICING='Preparando')
TOKEN = secrets.token_urlsafe(32)
STOP = threading.Event()
LOCK = threading.Lock()
DATA = {'link':'connecting', 'report':None, 'note':'Conectando con la impresora…'}

def update(**kw):
    with LOCK:
        DATA.update(kw)

def snapshot():
    with LOCK:
        out = DATA.copy()
    if out['report']:
        out['secondsAgo'] = max(0, int(time.monotonic() - out['report']['seen']))
        out['report'] = {k:v for k,v in out['report'].items() if k != 'seen'}
    return out

def mqtt_string(value):
    b = value.encode()
    return struct.pack('!H',len(b)) + b

def packet(header, body=b''):
    n = len(body)
    size = bytearray()
    while True:
        n, digit = divmod(n,128)
        size.append(digit | (128 if n else 0))
        if not n: return bytes([header])+size+body

def read_exact(conn, n):
    buf = bytearray()
    stop_at = time.monotonic()+12
    while len(buf)<n:
        if time.monotonic() > stop_at: raise TimeoutError('Paquete incompleto')
        part = conn.recv(n-len(buf))
        if not part: raise ConnectionError('La impresora cerró la conexión')
        buf.extend(part)
    return bytes(buf)

def read_packet(conn):
    header = conn.recv(1)  # a timeout here is harmless, no bytes consumed
    if not header: raise ConnectionError('La impresora cerró la conexión')
    try:
        length = 0
        for i in range(4):
            b = read_exact(conn,1)[0]
            length += (b & 127) * (128**i)
            if not b & 128:
                if length > 262144: raise ConnectionError('Reporte demasiado grande')
                return header[0], read_exact(conn,length)
    except TimeoutError as e:
        raise ConnectionError('Reporte incompleto: volvemos a conectar') from e
    raise ConnectionError('Paquete inválido')

def number(v, hi):
    if isinstance(v,str) and re.fullmatch(r'[0-9]{1,8}',v): v=int(v)
    return v if type(v) is int and 0<=v<=hi else None

def merge(old, frame, seen):
    p = frame.get('print') if isinstance(frame,dict) else None
    if not isinstance(p,dict): return old
    keys = {'gcode_state','mc_percent','mc_remaining_time','print_error'}
    if not keys.intersection(p): return old
    out = dict(old or {})
    if 'gcode_state' in p:
        raw = p['gcode_state']
        previous=out.get('phase')
        out['phase']=raw if isinstance(raw,str) and raw in STATES else None
        if out['phase'] in ('IDLE','INIT','PREPARE') and out['phase']!=previous:
            out.pop('percent',None);out.pop('minutes',None);out.pop('error',None)
    if 'mc_percent' in p: out['percent']=number(p['mc_percent'],100)
    if 'mc_remaining_time' in p: out['minutes']=number(p['mc_remaining_time'],20160)
    if 'print_error' in p: out['error']=number(p['print_error'],0xffffffff)
    if out.get('phase') == 'IDLE':
        out['percent']=None;out['minutes']=None
    out['seen']=seen
    return out

def connect_tls(address, expected=None, port=8883):
    # Trust on first use only after explicit human confirmation. No MQTT
    # credentials are sent on first probe or if the pinned fingerprint differs.
    context=ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    context.check_hostname=False
    context.verify_mode=ssl.CERT_NONE
    context.minimum_version=ssl.TLSVersion.TLSv1_2
    with socket.create_connection((address,port),timeout=6) as tcp:
        conn=context.wrap_socket(tcp)
    try:
        digest=hashlib.sha256(conn.getpeercert(binary_form=True)).hexdigest()
        if expected and not hmac.compare_digest(expected,digest):
            raise PermissionError('La huella de la impresora cambió. Revisá la IP y el equipo antes de iniciar de nuevo.')
        return conn,digest
    except BaseException:
        conn.close()
        raise

def monitor_session(conn, serial, password, emit=update, stopping=STOP):
    base='device/'+serial
    topic=base+'/report'
    client='quiron-'+secrets.token_hex(5)
    auth=mqtt_string('MQTT')+bytes([4,194,0,20])+mqtt_string(client)+mqtt_string('bblp')+mqtt_string(password)
    conn.sendall(packet(0x10,auth))
    head,body=read_packet(conn)
    if head!=0x20 or body!=b'\x00\x00':
        raise PermissionError('La impresora rechazó la sesión local. Revisá el código LAN y el firmware.')
    conn.sendall(packet(0x82,b'\x00\x01'+mqtt_string(topic)+b'\x00'))
    head,body=read_packet(conn)
    if head!=0x90 or body!=b'\x00\x01\x00':
        raise PermissionError('La impresora no autorizó la lectura de estado.')
    # Request a snapshot, never send any print or machine-control operation.
    conn.sendall(packet(0x30,mqtt_string(base+'/request')+b'{"pushing":{"sequence_id":"0","command":"pushall"}}'))
    emit(link='subscribed',note='Conectada. Esperando un reporte de la impresora…')
    conn.settimeout(2)
    ping_at=time.monotonic()
    pending=None; report=None
    while not stopping.is_set():
        now=time.monotonic()
        if pending is not None and now-pending>12: raise ConnectionError('La impresora dejó de responder')
        if pending is None and now-ping_at>9:
            conn.sendall(packet(0xC0));pending=now;ping_at=now
        try: head,body=read_packet(conn)
        except TimeoutError: continue
        if head==0xD0 and not body: pending=None
        if head&0xF6!=0x30 or head&1 or len(body)<2: continue
        n=int.from_bytes(body[:2],'big')
        if n+2>len(body) or body[2:2+n]!=topic.encode(): continue
        try: after=merge(report,json.loads(body[2+n:]),time.monotonic())
        except (ValueError,UnicodeError,RecursionError): continue
        if after is not report:
            report=after
            emit(link='live',report=report,note='Recibiendo datos reales de la impresora.')

def monitor(ip,serial,password,pin):
    delay=2
    while not STOP.is_set():
        try:
            with connect_tls(ip,pin)[0] as conn:
                monitor_session(conn,serial,password)
        except PermissionError as e:
            update(link='blocked',note=str(e));return
        except (OSError,ValueError):
            update(link='disconnected',note='Sin conexión. Reintentando por la red local…')
        STOP.wait(delay)
        delay=min(15,delay*2)

class Web(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def allowed(self):
        return self.headers.get('Host')==LOCAL
    def auth(self):
        host_origin=self.headers.get('Origin')
        supplied=self.headers.get('Authorization','')
        return host_origin in (None, 'http://'+LOCAL, ORIGIN) and hmac.compare_digest(supplied,'Bearer '+TOKEN)
    def send_document(self,data,kind,protected=False):
        self.send_response(200);self.send_header('Content-Type',kind)
        self.send_header('Content-Length',str(len(data)));self.send_header('Cache-Control','no-store')
        self.send_header('Referrer-Policy','no-referrer');self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'")
        if protected and self.headers.get('Origin')==ORIGIN:
            self.send_header('Access-Control-Allow-Origin',ORIGIN);self.send_header('Vary','Origin')
        self.end_headers();self.wfile.write(data)
    def do_GET(self):
        if not self.allowed(): return self.send_error(403)
        if self.path=='/api/estado':
            if not self.auth(): return self.send_error(403)
            return self.send_document(json.dumps(snapshot()).encode(),'application/json',True)
        paths={'/':('conexion.html','text/html; charset=utf-8'),'/conexion.html':('conexion.html','text/html; charset=utf-8'),'/conexion.js':('conexion.js','text/javascript; charset=utf-8'),'/laboratorio.css':('laboratorio.css','text/css; charset=utf-8'),'/conexion.css':('conexion.css','text/css; charset=utf-8')}
        if self.path not in paths: return self.send_error(404)
        name,typ=paths[self.path]
        self.send_document((ROOT/name).read_bytes(),typ)
    def do_OPTIONS(self):
        if not self.allowed() or self.path!='/api/estado' or self.headers.get('Origin')!=ORIGIN:
            return self.send_error(403)
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin',ORIGIN);self.send_header('Vary','Origin')
        self.send_header('Access-Control-Allow-Methods','GET')
        self.send_header('Access-Control-Allow-Headers','Authorization')
        self.send_header('Access-Control-Allow-Private-Network','true')
        self.end_headers()

def main():
    print('\nQUIRÓN GRANJA · CONEXIÓN REAL DE SOLO LECTURA\n')
    print('Usá una impresora con permiso de su dueño y una red confiable.')
    ip=ipaddress.IPv4Address(input('IP local de la impresora: ').strip())
    allowed=('10.0.0.0/8','172.16.0.0/12','192.168.0.0/16')
    if not any(ip in ipaddress.ip_network(x) for x in allowed):
        raise ValueError('Usá la IP privada del taller, no una IP pública.')
    serial=input('Número de serie de la impresora: ').strip().upper()
    if not re.fullmatch(r'[A-Z0-9]{6,40}',serial): raise ValueError('Revisá el número de serie.')
    conn,pin=connect_tls(str(ip))
    conn.close()
    print('Huella TLS que presentó esa dirección:',pin)
    print('Esta comprobación inicial confía en que ingresaste la IP correcta en una red de confianza.')
    if input('¿Confirmaste la IP en la pantalla de la impresora? [s/N] ').strip().lower()!='s': return
    code=getpass.getpass('Código de acceso LAN de esa impresora: ').strip()
    if not re.fullmatch(r'[A-Za-z0-9]{8,32}',code): raise ValueError('Revisá el código LAN.')
    with ThreadingHTTPServer(('127.0.0.1',8765),Web) as server:
        worker=threading.Thread(target=monitor,args=(str(ip),serial,code,pin),daemon=True);worker.start()
        local='http://'+LOCAL+'/conexion.html#'+TOKEN
        print('\nEl panel abre en esta PC. No compartas el enlace de esta sesión.')
        print('Si no abre automáticamente, copiá el enlace que figura acá:')
        print(local)
        if not webbrowser.open(local): pass
        print('Dejá esta ventana abierta mientras hacés la prueba. Ctrl+C para salir.')
        try: server.serve_forever()
        except KeyboardInterrupt: pass
        finally: STOP.set()

if __name__=='__main__':
    try: main()
    except (OSError,ValueError) as e: print('No se pudo iniciar:',e)
