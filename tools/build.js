// Bundle every game dependency for direct file:// play, without a server.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname,'..');
const read = f => fs.readFileSync(path.join(root,f),'utf8');
const img = f => 'data:image/'+path.extname(f).slice(1)+';base64,'+fs.readFileSync(path.join(root,f)).toString('base64');
const inline = read('index.html')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_,f) => '<style>\n'+read(f)
    .replace(/url\(\.\.\/(assets\/[^)]+)\)/g,(_,asset) => 'url('+img(asset)+')')+'\n</style>')
  .replace(/src="(assets\/[^"]+)"/g, (_,f) => 'src="'+img(f)+'"')
  .replace(/<script src="(src\/[^"]+)"><\/script>/g,(_,f)=>{
    const src = read(f);
    new vm.Script(src,{filename:f});
    if(/<\/script/i.test(src))throw new Error('Unexpected closing tag: '+f);
    return '<script>\n'+src+'\n</script>';
  });
if(/src="(?!data:)|url\(\.\.\/|rel="stylesheet"/.test(inline))throw new Error('Incomplete bundle');
fs.writeFileSync(path.join(root,'Jiuzhou-Chronicles.html'),inline.replace('<body>','<body data-chronicles="start">'));
console.log('Jiuzhou-Chronicles.html',Buffer.byteLength(inline));
// Keep the previous entry point working for existing shortcuts and tests.
for(const file of ['九州·争鸣.html','Sixiang-Conquest.html']){
  fs.writeFileSync(path.join(root,file),inline);
  console.log(file,Buffer.byteLength(inline),'bytes');
}
