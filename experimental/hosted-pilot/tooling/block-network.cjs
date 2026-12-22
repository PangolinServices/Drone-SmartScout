'use strict';
// Build/test has no reason to create outbound sockets. Fail on any attempted connection.
const deny=()=>{throw new Error('OFFLINE_ONLY')};
require('node:net').Socket.prototype.connect=deny;
require('node:tls').connect=deny;
for(const k of ['lookup','resolve','resolve4','resolve6']){require('node:dns')[k]=deny;require('node:dns').promises[k]=deny}
