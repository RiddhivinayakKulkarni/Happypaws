const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const files = {'/':'index.html','/index.html':'index.html','/styles.css':'styles.css','/app.js':'app.js','/config.js':'config.js','/admin':'admin.html','/admin.html':'admin.html','/admin.js':'admin.js'};
http.createServer((req,res)=>{
 const file=files[new URL(req.url,'http://localhost').pathname];
 if(!file){res.writeHead(404);return res.end('Not found');}
 res.setHeader('Content-Type',{'html':'text/html','css':'text/css','js':'text/javascript'}[path.extname(file).slice(1)]+'; charset=utf-8');
 fs.createReadStream(path.join(__dirname,file)).pipe(res);
}).listen(process.env.PORT || 3000,'0.0.0.0');
