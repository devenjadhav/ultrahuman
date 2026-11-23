import type { Attachment } from '@ultrahuman/core'

type Request={
  base:string;accountId:string;draftId:string;file:File;contentId?:string
  signal:AbortSignal;progress:(percent:number)=>void;preview:boolean
}
export function uploadAttachment({base,accountId,draftId,file,contentId,signal,progress,preview}:Request):Promise<Attachment>{
  return new Promise((resolve,reject)=>{
    const request=preview?new FileReader():new XMLHttpRequest()
    const abort=()=>request.abort()
    function finish(){signal.removeEventListener('abort',abort)}
    request.onabort=()=>{finish();reject(new DOMException('Upload cancelled','AbortError'))}
    request.onerror=()=>{finish();reject(Error('Attachment failed'))}
    if(signal.aborted){reject(new DOMException('Upload cancelled','AbortError'));return}
    signal.addEventListener('abort',abort,{once:true})
    const onProgress=(e:ProgressEvent)=>{if(e.lengthComputable)progress(100*e.loaded/e.total)}
    if(request instanceof FileReader){
      request.onprogress=onProgress
      request.onload=()=>{finish();resolve({id:contentId ?? crypto.randomUUID(),messageId:draftId,filename:file.name,mimeType:file.type||'application/octet-stream',size:file.size,isInline:!!contentId,contentId,url:String(request.result)})}
      request.readAsDataURL(file)
    }else{
      const url=new URL('/api/'+encodeURIComponent(accountId)+'/attachments',base)
      url.searchParams.set('filename',file.name)
      url.searchParams.set('mimeType',file.type||'application/octet-stream')
      if(contentId)url.searchParams.set('contentId',contentId)
      request.open('POST',url)
      request.upload.onprogress=onProgress;request.responseType='json'
      request.setRequestHeader('Content-Type','application/octet-stream')
      request.onload=()=>{
        finish()
        const a=request.response as Attachment|undefined
        if(request.status<200||request.status>=300||!a?.id||!a.messageId){reject(Error('Attachment failed'));return}
        resolve(a)
      }
      request.send(file)
    }
  })
}
export function attachmentPreview(a:Attachment,base:string) {
  if(!a.url)return ''
  if(/^data:image\/(?:png|jpeg|webp|avif|gif);base64,[a-z\d+/=\s]+$/i.test(a.url))return a.url
  try {
    const url=new URL(a.url,base)
    if(url.origin===new URL(base).origin && url.pathname.startsWith('/api/') && url.pathname.includes('/attachments/'))return url.href
  }catch{/* Broken provider metadata leaves the attachment label visible. */}
  return ''
}

