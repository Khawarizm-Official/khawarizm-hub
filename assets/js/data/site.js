/* Single source of truth for site-wide content: links, navigation, social accounts, taxonomy.
   Replace every '#' with a real URL. Pages read these through data-link attributes and components. */
window.HUB=window.HUB||{};
HUB.site={
  url:'https://khawarizmhub.vercel.app', name:'مجتمع خوارزم', nameEn:'Khawarizm Hub', logo:'assets/img/logo.jpg',
  links:{youtube:'#',official:'#',officialAbout:'#',officialServices:'#',whatsapp:'#',telegram:'#',facebook:'#',linkedin:'#',instagram:'#',tiktok:'#',x:'#',email:'#'},
  nav:[{href:'opportunities.html',key:'opportunities',label:'الفرص',icon:'trophy'},{href:'courses.html',key:'courses',label:'الكورسات',icon:'book'},{href:'community.html',key:'community',label:'المجتمع',icon:'users'},{href:'about.html',key:'about',label:'عن خوارزم',icon:'globe'}],
  social:[['youtube','يوتيوب','yt','pink'],['whatsapp','واتساب','wa','green'],['telegram','تيليجرام','tg','blue'],['facebook','فيسبوك','fb','purple'],['linkedin','لينكدإن','li','blue'],['instagram','إنستجرام','ig','pink'],['tiktok','تيك توك','tk','yellow'],['x','إكس','x','white'],['email','البريد','mail','yellow']],
  footer:[
    {title:'الفرص',links:[['منح','opportunities.html?type=grant'],['مسابقات','opportunities.html?type=competition'],['كورسات مجانية','opportunities.html?type=course'],['ورش','opportunities.html?type=workshop']]},
    {title:'المجتمع',links:[['الجروبات','community.html#groups'],['اقترح تحسين','community.html#suggest'],['الكورسات (قريبًا)','courses.html']]},
    {title:'خوارزم',links:[['الموقع الرسمي ↗','#','official'],['عن خوارزم وخدماتنا','about.html'],['تواصل معنا','#','email']]}
  ]
};
HUB.taxonomy=HUB_SCHEMA.taxonomy; /* single source: shared/schema.js */
