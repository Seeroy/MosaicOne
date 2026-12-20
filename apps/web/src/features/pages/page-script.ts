// `window.mosaic` of a sandboxed page, runs before page code so only this document owns the port
const SCRIPT = `(function (nonce) {
  var channel = new MessageChannel();
  var port = channel.port1;
  var waiting = new Map();
  var last = 0;
  var text = JSON.stringify;
  var read = JSON.parse;
  port.onmessage = function (event) {
    var reply = read(event.data);
    var asked = waiting.get(reply.id);
    if (!asked) return;
    waiting.delete(reply.id);
    if (reply.ok) asked.resolve(reply.result);
    else asked.reject(new Error(reply.error));
  };
  function ask(message) {
    return new Promise(function (resolve, reject) {
      message.id = ++last;
      waiting.set(message.id, { resolve: resolve, reject: reject });
      try {
        port.postMessage(text(message));
      } catch (error) {
        waiting.delete(message.id);
        reject(error);
      }
    });
  }
  Object.defineProperty(window, "mosaic", {
    value: Object.freeze({
      data: function (name) { return ask({ op: "data", name: name }); },
      storage: Object.freeze({
        get: function (key) { return ask({ op: "storage.get", key: key }); },
        set: function (key, value) { return ask({ op: "storage.set", key: key, value: value }); },
        remove: function (key) { return ask({ op: "storage.remove", key: key }); },
        keys: function () { return ask({ op: "storage.keys" }); }
      })
    })
  });
  parent.postMessage({ mosaic: "connect", nonce: nonce }, "*", [channel.port2]);
  if (document.currentScript) document.currentScript.remove();
})`;

const NONCE = /^[0-9a-f]{32}$/;

/** Per document, so the host knows the connect comes from the document it just set */
export const newNonce = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

export function pageScript(nonce: string): string {
  if (!NONCE.test(nonce)) throw new Error("A nonce is 32 hex digits");
  return `<script>${SCRIPT}("${nonce}");</script>`;
}
