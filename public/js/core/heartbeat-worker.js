// Browsers throttle timers in background tabs; a worker keeps the realtime heartbeat on time.
let timer = null;
onmessage = (e) => {
  clearInterval(timer);
  if(e.data === 'start') timer = setInterval(() => postMessage('beat'), 25000);
};
