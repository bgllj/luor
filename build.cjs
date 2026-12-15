const esbuild=require("esbuild"),fs=require('fs');
const js=esbuild.buildSync({entryPoints:['src/main.js'],bundle:true,format:'iife',target:'es2020',minify:true,write:false,loader:{'.webp':'dataurl','.jpg':'dataurl'}}).outputFiles[0].text;
const html=fs.readFileSync("src/shell.html","utf8").replace("/*CSS*/",()=>fs.readFileSync("src/style.css","utf8")+"\n").replace("/*APP*/",()=>js.replaceAll('</script','<\\/script'));
const credits='Sky • Kloppenheim 06 Pure Sky, Greg Zaal and Jarod Guest. Wood • Weathered Brown Planks. Rock • Rock Boulder Dry. https://polyhaven.com/a/rock_boulder_dry. Poly Haven (CC0) https://polyhaven.com/a/kloppenheim_06_puresky https://polyhaven.com/a/weathered_brown_planks\n'+fs.readFileSync("node_modules/three/LICENSE","utf8");
fs.mkdirSync('dist',{recursive:true});fs.writeFileSync("dist/index.html",html+"\n<!--\n"+credits+"\n-->\n");
fs.copyFileSync('dist/index.html','index.html');
