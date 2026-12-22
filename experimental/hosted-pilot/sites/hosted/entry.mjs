import {createHostedWorker} from './gate.mjs';
import {scoutWorkerRoute} from '../../src/lib/scout/providers.ts';

// Standalone private Worker only. Native Sites still uses its existing dispatch and Worker.
export default createHostedWorker({
  scout:scoutWorkerRoute,
  addLogout:(response,form)=>new HTMLRewriter().on('body',{element(body){body.prepend(form,{html:true});}}).transform(response),
});
