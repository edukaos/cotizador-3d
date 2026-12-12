const $=s=>document.querySelector(s),setup=document.body.dataset.setup==='yes';
if(setup){
  $('#install').hidden=false;$('#code').required=true;$('#password').autocomplete='new-password';
  $('#intro').textContent='Usá el código de la PC servidor y elegí una contraseña de al menos 12 caracteres.';
  $('button').textContent='Crear cuenta de administrador';
}
$('#access').onsubmit=async e=>{
  e.preventDefault();$('button').disabled=true;
  try{
    const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json','X-Quiron':'taller'},body:JSON.stringify({login:$('#login').value,password:$('#password').value,code:$('#code').value})});
    if(!r.ok)throw Error((await r.json()).error);
    location.replace('/');
  }catch(e){$('[role=alert]').textContent=e.message;$('button').disabled=false;}
};