// The ear: measures a recording in the page with notewright (its C# reader as WebAssembly, its Python in Pyodide). The sound never leaves the device.
const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.mjs';
globalThis.dotnetSidecar = true;            // without this .NET takes the worker for one of its own threads and waits forever
console.info = console.log = () => {};      // the engine prints every measurement it takes
let engine, bridge, fs, base, app;

const ready = {};
const once = (name, job) => ready[name] ??= job().catch(e => { ready[name] = null; throw e; });
const bootEngine = () => once('engine', async () => {
  const { dotnet } = await import(base + 'engine/dotnet.js');
  const { getAssemblyExports, getConfig } = await dotnet.create();
  engine = (await getAssemblyExports(getConfig().mainAssemblyName)).WebEntry;
});
const bootPython = () => once('python', async () => {
  const [{ loadPyodide }, zip] = await Promise.all([import(PYODIDE), fetch(app + 'notewright.zip').then(r => { if (!r.ok) throw new Error(`notewright.zip (${r.status})`); return r.arrayBuffer(); })]);
  const py = await loadPyodide();
  py.FS.mkdirTree('/nw'); py.FS.mkdirTree('/tmp/s');
  py.unpackArchive(zip, 'zip', { extractDir: '/nw' });
  py.runPython("import sys; sys.path.insert(0, '/nw'); import bridge");
  py.globals.set('_run', args => engine.Run(args.toJs()));
  py.runPython('bridge.engine_run = _run; bridge.setup("{}")');
  bridge = py.globals.get('bridge'); fs = py.FS;
});

let queue = Promise.resolve();
onmessage = ({ data }) => {
  if (data.base) { ({ base, app } = data); return; }
  queue = queue.then(async () => {
    try {
      await Promise.all([bootEngine(), bootPython()]);
      if (!data.wav) return postMessage({ id: data.id, result: {} });
      postMessage({ id: data.id, step: '빠르기와 조를 재는 중' });
      engine.Put('/tmp/s/heard.wav', new Uint8Array(data.wav));
      fs.writeFile('/tmp/s/heard.wav', new Uint8Array(1));
      try { postMessage({ id: data.id, result: JSON.parse(bridge.heard('/tmp/s/heard.wav', 0)) }); } finally { engine.Take('/tmp/s/heard.wav'); }
    } catch (e) { postMessage({ id: data.id, error: String(e.message || e).slice(-300) }); }
  });
};
