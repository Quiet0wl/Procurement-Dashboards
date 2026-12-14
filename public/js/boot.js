// Runs in <head> before first paint so the saved theme and signed-in view never flash. A file, not inline, to satisfy the CSP.
(function(){
  var h = document.documentElement, signedIn = false;
  try{
    signedIn = !!sessionStorage.getItem('nukhbawi-demo-session') || Object.keys(localStorage).some(function(k){ return /^sb-.+-auth-token$/.test(k); });
    if(localStorage.getItem('nukhbawi_theme') === 'dark') h.setAttribute('data-theme', 'dark');
    if(localStorage.getItem('nukhbawi_side_mini') === '1') h.classList.add('side-mini');
  }catch(e){}
  h.setAttribute('data-boot', signedIn ? 'app' : 'login');
})();
