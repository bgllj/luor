const esbuild=require("esbuild"),fs=require('fs');
const js=esbuild.buildSync({entryPoints:['src/main.js'],bundle:true,format:'iife',target:'es2020',minify:true,write:false,loader:{'.webp':'dataurl','.jpg':'dataurl'}}).outputFiles[0].text;
const css=fs.readFileSync('src/style.css','utf8').replace('url(./academy.woff2)',
  'url(data:font/woff2;base64,'+fs.readFileSync('src/academy.woff2').toString('base64')+')');
const html=fs.readFileSync("src/shell.html","utf8").replace("/*CSS*/",()=>css+"\n").replace("/*APP*/",()=>js.replaceAll('</script','<\\/script'));
const credits=fs.readFileSync('src/academy-OFL.txt','utf8')+'\n'+'Sky • Kloppenheim 06 Pure Sky, Greg Zaal and Jarod Guest. Wood • Weathered Brown Planks. Rock • Rock Boulder Dry. https://polyhaven.com/a/rock_boulder_dry. Poly Haven (CC0) https://polyhaven.com/a/kloppenheim_06_puresky https://polyhaven.com/a/weathered_brown_planks\n'+['three/LICENSE','peerjs/LICENSE','mqtt/LICENSE.md','peerjs-js-binarypack/LICENSE','eventemitter3/LICENSE','sdp/LICENSE','webrtc-adapter/LICENSE.md','@msgpack/msgpack/LICENSE']
  .map(file=>fs.readFileSync('node_modules/'+file,'utf8')).join('\n');
fs.mkdirSync('dist',{recursive:true});fs.writeFileSync("dist/index.html",html+"\n<!--\n"+credits+"\n-->\n");
fs.copyFileSync('dist/index.html','index.html');
