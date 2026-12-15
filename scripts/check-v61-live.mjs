// Verify the actual Vite dev server serves the v61 entrypoint and stylesheet.
const address=(process.argv[2]||'http://localhost:5173').replace(/\/+$/,'');
const target=address+'/?furtherDebug=1';
console.log('Checking running app:',address);
try {
 const [mainResponse,styleResponse] = await Promise.all([
  fetch(address+'/src/main.jsx',{signal:AbortSignal.timeout(6500),redirect:'follow'}),
  fetch(address+'/src/styles/onboarding-v61.css',{signal:AbortSignal.timeout(6500),redirect:'follow'}),
 ]);
 const main=await mainResponse.text();const css=await styleResponse.text();
 const mainOK=mainResponse.ok && main.includes('furtherDebug') && main.includes('onboarding-v61.css');
 const cssOK=styleResponse.ok && css.includes('--further-highlight-lime') && css.includes('app-layout--medications');
 console.log(`${mainOK?'PASS':'FAIL'} Vite serves v61 main.jsx`);
 console.log(`${cssOK?'PASS':'FAIL'} Vite serves v61 mobile stylesheet`);
 if(!mainOK||!cssOK){
  console.error('The running server appears to use an older/different project. Stop the old server and restart from the folder printed by check-v61-install.mjs.');
  process.exit(1);
 }
 console.log('LIVE v61 confirmed. Open '+target+' and look for the temporary "Further v61 loaded" marker.');
} catch (error) {
 console.error('Could not reach local Vite at '+address+'. Start it with npm run dev -- --port 5173 --strictPort');
 console.error(String(error.message||error));process.exit(1);
}
