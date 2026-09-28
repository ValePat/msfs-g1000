const EventEmitter = require('events');
const {
  open, Protocol, SimConnectPeriod, SimConnectDataType, DataRequestFlag,
  ClientDataPeriod, ClientDataRequestFlag, FacilityListType,
} = require('node-simconnect');
const { SIMVARS } = require('./simvars');
const { K_EVENTS, H_EVENTS } = require('./events');

const USER = 0;
const DEF_VARS = 1;
const REQ_VARS = 1;
const REQ_AIRPORTS = 2;
const PRIORITY_HIGHEST = 1;
const GROUPID_IS_PRIORITY = 0x10;

// MobiFlight WASM module. The shared "MobiFlight" channel is only used to register our own
// client; commands then go over that dedicated channel so we never clash with MobiFlight
// Connector. (Module 1.0.x does not answer MF.Ping on the shared channel.)
const MF_SIZE = 1024;
const MF_CMD_AREA = 11;
const MF_RESP_AREA = 12;
const MF_OWN_CMD_AREA = 13;
const MF_CMD_DEF = 21;
const MF_RESP_DEF = 22;
const MF_REQ_RESP = 31;

class SimConnectClient extends EventEmitter {
  constructor() {
    super();
    this.handle = null;
    this.connected = false;
    this.kIds = new Map();
    this.mobiflight = false;
    this._timers = [];
    this._connecting = false;
  }

  start() { this._connect(); }

  async _connect() {
    if (this._connecting || this.connected) return;
    this._connecting = true;
    try {
      const { recvOpen, handle } = await open('G1000 Web App', Protocol.KittyHawk);
      this.handle = handle;
      this.connected = true;
      console.log(`Connected to ${recvOpen.applicationName}`);
      this._setupVars();
      this._setupEvents();
      this._setupMobiFlight();
      this._setupAirports();
      handle.on('simObjectData', (r) => this._onData(r));
      handle.on('clientData', (r) => this._onClientData(r));
      handle.on('airportList', (r) => this._onAirports(r));
      handle.on('exception', (e) => this.emit('simException', e));
      handle.on('quit', () => this._disconnect());
      handle.on('close', () => this._disconnect());
      handle.on('error', () => this._disconnect());
      this.emit('connected');
    } catch {
      setTimeout(() => this._connect(), 5000);
    } finally {
      this._connecting = false;
    }
  }

  _disconnect() {
    if (!this.connected) return;
    this.connected = false;
    this.mobiflight = false;
    this.handle = null;
    this._timers.forEach(clearInterval);
    this._timers = [];
    console.log('MSFS disconnected — retrying in 5 s');
    this.emit('disconnected');
    setTimeout(() => this._connect(), 5000);
  }

  // ---------------- SimVars ----------------
  _setupVars() {
    SIMVARS.forEach((v, i) => {
      this.handle.addToDataDefinition(DEF_VARS, v.name, v.unit, v.type || SimConnectDataType.FLOAT64, v.eps || 0, i);
    });
    this.handle.requestDataOnSimObject(
      REQ_VARS, DEF_VARS, USER, SimConnectPeriod.SIM_FRAME,
      DataRequestFlag.DATA_REQUEST_FLAG_CHANGED | DataRequestFlag.DATA_REQUEST_FLAG_TAGGED
    );
  }

  _onData(r) {
    if (r.requestID !== REQ_VARS) return;
    const out = {};
    for (let n = 0; n < r.defineCount; n++) {
      const idx = r.data.readInt32();
      const v = SIMVARS[idx];
      if (!v) return; // unknown index: stop, buffer offset no longer trustworthy
      let value = v.type === SimConnectDataType.STRING32 ? r.data.readString32().trim() : r.data.readFloat64();
      if (v.xf) value = v.xf(value);
      out[v.key] = value;
    }
    this.emit('data', out);
  }

  // ---------------- K events ----------------
  _setupEvents() {
    K_EVENTS.forEach((name, i) => {
      const id = 1000 + i;
      this.kIds.set(name, id);
      this.handle.mapClientEventToSimEvent(id, name);
    });
  }

  sendK(name, value = 0) {
    const id = this.kIds.get(name);
    if (!this.connected || id === undefined) return false;
    // event data is a DWORD; wrap negatives so e.g. -500 fpm survives
    const data = Math.round(value) >>> 0;
    this.handle.transmitClientEvent(USER, id, data, PRIORITY_HIGHEST, GROUPID_IS_PRIORITY);
    return true;
  }

  // ---------------- MobiFlight WASM bridge (H events) ----------------
  _setupMobiFlight() {
    const h = this.handle;
    try {
      h.mapClientDataNameToID('MobiFlight.Command', MF_CMD_AREA);
      h.mapClientDataNameToID('MobiFlight.Response', MF_RESP_AREA);
      h.addToClientDataDefinition(MF_CMD_DEF, 0, MF_SIZE);
      h.addToClientDataDefinition(MF_RESP_DEF, 0, MF_SIZE);
      h.requestClientData(MF_RESP_AREA, MF_REQ_RESP, MF_RESP_DEF, ClientDataPeriod.ON_SET,
        ClientDataRequestFlag.CLIENT_DATA_REQUEST_FLAG_DEFAULT);
    } catch {
      return;
    }
    // A fresh client name per connection: the module goes silent if a name is re-registered.
    this._mfClient = `G1000Web${Date.now() % 1000000}`;
    const register = () => {
      if (this.mobiflight || !this.connected) return;
      this._mfWrite(MF_CMD_AREA, `MF.Clients.Add.${this._mfClient}`);
    };
    setTimeout(register, 1000);
    this._timers.push(setInterval(register, 10000)); // module may still be loading at connect
  }

  _onClientData(r) {
    if (r.requestID !== MF_REQ_RESP || this.mobiflight) return;
    const msg = r.data.readString(MF_SIZE).replace(/\0.*$/s, '');
    if (msg !== `MF.Clients.Add.${this._mfClient}.Finished`) return;
    this.handle.mapClientDataNameToID(`${this._mfClient}.Command`, MF_OWN_CMD_AREA);
    this.mobiflight = true;
    console.log(`MobiFlight WASM module linked (client ${this._mfClient}) — bezel keys drive the in-sim G1000`);
    this.emit('bridge', true);
  }

  _mfWrite(area, cmd) {
    const buf = Buffer.alloc(MF_SIZE);
    buf.write(cmd, 'utf8');
    try {
      this.handle.setClientData(area, MF_CMD_DEF, 0, 0, MF_SIZE, buf);
    } catch { /* module not installed */ }
  }

  sendH(controlId, unit) {
    const tpl = H_EVENTS[controlId];
    if (!tpl || !this.mobiflight || !this.connected) return false;
    this._mfWrite(MF_OWN_CMD_AREA, `MF.SimVars.Set.(>H:${tpl.replace('#', unit === 'MFD' ? 'MFD' : 'PFD')})`);
    // The module only reacts when the command text changes, so a repeated click (e.g. turning
    // the FMS knob several detents) would be dropped without resetting the channel in between.
    this._mfWrite(MF_OWN_CMD_AREA, 'MF.DummyCmd');
    return true;
  }

  // ---------------- Nearest airports ----------------
  _setupAirports() {
    this._airportBuf = [];
    const req = () => {
      this._airportBuf = [];
      try { this.handle.requestFacilitiesList(FacilityListType.AIRPORT, REQ_AIRPORTS); } catch { /* ignore */ }
    };
    setTimeout(req, 3000);
    this._timers.push(setInterval(req, 30000));
  }

  _onAirports(r) {
    if (r.requestID !== REQ_AIRPORTS) return;
    for (const a of r.airports) {
      this._airportBuf.push({ icao: a.icao.trim(), lat: a.latitude, lon: a.longitude, elev: Math.round(a.altitude * 3.28084) });
    }
    if (r.entryNumber >= r.outOf - 1) this.emit('airports', this._airportBuf);
  }
}

module.exports = { SimConnectClient };
