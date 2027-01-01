const {randomBytes,createCipheriv,createDecipheriv} = require('node:crypto');
const sharp = require('sharp');
const { PDFDocument, PDFDict, PDFName } = require('pdf-lib');
const maxSize = 3 * 1024 * 1024;

async function normalize(file) {
  if (!file.size || file.size>maxSize) throw new Error('Size');
  const buffer=file.buffer;
  if (file.mimetype==='application/pdf' && buffer.subarray(0,5).toString()==='%PDF-') {
    const doc=await PDFDocument.load(buffer,{throwOnInvalidObject:true,updateMetadata:false});
    if (!doc.getPageCount() || doc.getPageCount()>12) throw new Error('Pages');
    // Reject interactive forms, attachments and active actions. Serve PDFs as attachments only.
    for(const [,object] of doc.context.enumerateIndirectObjects()) {
      const dict=object instanceof PDFDict ? object : object.dict;
      if (!(dict instanceof PDFDict)) continue;
      if (['OpenAction','AA','JS','JavaScript','EmbeddedFiles','AcroForm','Launch','RichMedia']
        .some(key=>dict.has(PDFName.of(key)))) throw new Error('Interactive document');
    }
    const bytes=Buffer.from(await doc.save());
    if (bytes.length>maxSize) throw new Error('Size');
    return {type:'pdf',bytes};
  }
  const format=file.mimetype==='image/png'?'png':file.mimetype==='image/jpeg'?'jpeg':null;
  if (!format) throw new Error('Unsupported');
  const image=sharp(buffer,{limitInputPixels:16000000,failOn:'warning'});
  const metadata=await image.metadata();
  if(metadata.format!==format || metadata.pages>1) throw new Error('Invalid image');
  const bytes=await image.rotate().resize({width:2400,height:2400,fit:'inside',withoutEnlargement:true})
    .flatten({background:'#ffffff'}).jpeg({quality:90}).toBuffer();
  if(bytes.length>maxSize) throw new Error('Size');
  const tiny=await sharp(bytes).resize(96,96,{fit:'fill'}).greyscale().raw().toBuffer();
  const {entropy}=await sharp(tiny,{raw:{width:96,height:96,channels:1}}).stats();
  const warning=Math.min(metadata.width,metadata.height)<320?'Low resolution. Confirm the original is legible.':
    entropy<1?'Very little visual detail. Check for a blank or obscured image.':undefined;
  return {type:'jpg',bytes,warning};
}

// The authenticated context binds each file to a particular creator, revision and slot.
function encrypt(bytes,key,context) {
  const iv=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',key,iv);
  cipher.setAAD(Buffer.from(context));
  const data=Buffer.concat([cipher.update(bytes),cipher.final()]);
  return Buffer.concat([iv,cipher.getAuthTag(),data]);
}
function decrypt(bytes,key,context) {
  const cipher=createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12));
  cipher.setAAD(Buffer.from(context));
  cipher.setAuthTag(bytes.subarray(12,28));
  return Buffer.concat([cipher.update(bytes.subarray(28)),cipher.final()]);
}

module.exports = {normalize, encrypt, decrypt, maxSize};
