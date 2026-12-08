// Relógio do metrônomo num worker: o setInterval da página fica lento quando a janela vai para segundo plano,
// e o worker não. Ele só avisa a página de 25 em 25 ms; quem marca o tempo é o relógio de áudio.
let id = null;
onmessage = (e) => {
  clearInterval(id);
  id = e.data === "start" ? setInterval(() => postMessage("tick"), 25) : null;
};
