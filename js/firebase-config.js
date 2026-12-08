/* Configuración pública de Firebase. Las reglas de Firestore protegen los datos;
   no colocar aquí claves privadas ni credenciales de cuentas de servicio. */
window.COTIZADOR_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCSJZUPK6Tx1WNfIqGF4gNJUmqn8pKYmdI',
  authDomain: 'quiron3d-tienda.firebaseapp.com',
  projectId: 'quiron3d-tienda',
  storageBucket: 'quiron3d-tienda.firebasestorage.app',
  messagingSenderId: '1018289358334',
  appId: '1:1018289358334:web:68936ce3173662d8c42caf'
};
// Habilitar después de configurar Google, dominios y reglas privadas en Firebase.
window.COTIZADOR_ACCOUNT_ENABLED = true;
// Cliente OAuth web (público) para pedir permisos de Drive y Calendar. Vacío = esas funciones apagadas.
if (typeof window.COTIZADOR_GOOGLE_CLIENT_ID !== 'string') window.COTIZADOR_GOOGLE_CLIENT_ID = '1018289358334-99m6gleh3ss21c0gn7hamkuif9g3lk97.apps.googleusercontent.com';
