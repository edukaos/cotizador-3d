import http.client, json, socket, ssl, subprocess, tempfile, threading, unittest
from pathlib import Path
import puente as p

class BridgeTest(unittest.TestCase):
    def test_partial_reporting_no_assumptions(self):
        a=p.merge(None,{'print':{'gcode_state':'RUNNING','mc_percent':'42','print_error':0}},1)
        b=p.merge(a,{'print':{'mc_remaining_time':17,'subtask_name':'private'}},2)
        self.assertEqual((b['percent'],b['minutes'],b['phase']),(42,17,'RUNNING'))
        self.assertNotIn('subtask_name',b)
        self.assertIs(p.merge(b,{'print':{'subtask_name':'other'}},3),b)
        self.assertIsNone(p.merge(b,{'print':{'gcode_state':'IDLE','mc_percent':100}},4)['percent'])

    def test_loopback_requires_session(self):
        s=p.ThreadingHTTPServer(('127.0.0.1',0),p.Web)
        t=threading.Thread(target=s.serve_forever,daemon=True);t.start()
        try:
            def req(headers):
                c=http.client.HTTPConnection('127.0.0.1',s.server_port,timeout=2)
                c.request('GET','/api/estado',headers=headers)
                r=c.getresponse()
                answer=r.status,r.headers.get('Access-Control-Allow-Origin'),r.read()
                c.close()
                return answer
            h={'Host':p.LOCAL,'Authorization':'Bearer '+p.TOKEN}
            self.assertEqual(req({'Host':p.LOCAL})[0],403)
            self.assertEqual(req(dict(h,Origin='https://example.com'))[0],403)
            self.assertEqual(req(dict(h,Host='evil.test'))[0],403)
            ok=req(dict(h,Origin=p.ORIGIN))
            self.assertEqual(ok[:2],(200,p.ORIGIN))
            self.assertIn('link',json.loads(ok[2]))
            self.assertNotIn(p.TOKEN.encode(),ok[2])
        finally: s.shutdown();s.server_close()

    def test_pinned_tls_end_to_end(self):
        with tempfile.TemporaryDirectory() as folder:
            key=Path(folder)/'key';cert=Path(folder)/'cert'
            subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-keyout',str(key),'-out',str(cert),'-days','1','-subj','/CN=fixture'],check=True,capture_output=True)
            context=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
            context.load_cert_chain(cert,key)
            context.num_tickets=0
            with socket.socket() as server:
                server.bind(('127.0.0.1',0));server.listen()
                serial='TEST1234';topic='device/'+serial+'/report'
                problems=[];captured=[]
                def broker():
                    try:
                        for i in range(3):
                            with server.accept()[0] as tcp,context.wrap_socket(tcp,server_side=True) as c:
                                c.settimeout(3)
                                if i<2:
                                    try: self.assertEqual(c.recv(1),b'')
                                    except (ConnectionResetError,ssl.SSLError): pass
                                    continue
                                head,pay=p.read_packet(c); self.assertEqual(head,0x10);self.assertTrue(pay.endswith(p.mqtt_string('12345678')))
                                c.sendall(p.packet(0x20,b'\0\0'))
                                self.assertEqual(p.read_packet(c),(0x82,b'\0\1'+p.mqtt_string(topic)+b'\0'))
                                c.sendall(p.packet(0x90,b'\0\1\0'))
                                head,pay=p.read_packet(c);self.assertEqual(head,0x30)
                                self.assertEqual(json.loads(pay[2+int.from_bytes(pay[:2],'big'):]),{'pushing':{'sequence_id':'0','command':'pushall'}})
                                for info in [{'gcode_state':'RUNNING','mc_percent':20},{'mc_remaining_time':15},{'print_error':123},{'gcode_state':'FINISH','mc_percent':100,'print_error':0}]:
                                    c.sendall(p.packet(0x30,p.mqtt_string(topic)+json.dumps({'print':info}).encode()))
                    except Exception as e: problems.append(e)
                t=threading.Thread(target=broker,daemon=True);t.start()
                args=('127.0.0.1',);port=server.getsockname()[1]
                c,pin=p.connect_tls(*args,port=port);c.close()
                with self.assertRaises(PermissionError):p.connect_tls(*args,expected='0'*64,port=port)
                with p.connect_tls(*args,expected=pin,port=port)[0] as c:
                    with self.assertRaises(ConnectionError):p.monitor_session(c,serial,'12345678',emit=lambda **d:captured.append(d))
                t.join(4)
                self.assertFalse(problems,problems)
                self.assertEqual([x['report']['percent'] for x in captured if 'report' in x],[20,20,20,100])
                self.assertEqual(captured[-2]['report']['error'],123)
                self.assertEqual(captured[-1]['report']['phase'],'FINISH')

if __name__=='__main__': unittest.main()
