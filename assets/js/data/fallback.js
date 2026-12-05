/* Fallback content shown ONLY when the API is unreachable (file:// preview, static hosting without /api).
   Real content lives in the admin (/admin) and is served by /api/public. All values are placeholders. */
window.HUB=window.HUB||{};
HUB.fallbackExtra={
  groups:[{id:'grp-1',title:'جروب الورش',description:'ورش وأنشطة برمجة ومشاريع مع بعض.',whatsappUrl:'#',telegramUrl:'#',members:'[عدد]'},{id:'grp-2',title:'جروب منح اللغة الألمانية',description:'متابعة منح ودورات اللغة الألمانية.',whatsappUrl:'#',telegramUrl:'',members:'[عدد]'},{id:'grp-3',title:'[جروب آخر]',description:'مكان لجروب جديد.',whatsappUrl:'#',telegramUrl:'',members:''}],
  activities:[{id:'act-1',title:'[اسم النشاط]',status:'active',date:'[الموعد]'},{id:'act-2',title:'[اسم النشاط]',status:'soon',date:'[الموعد]'}],
  courses:[{id:'crs-1',title:'[اسم الكورس]',status:'soon',level:'beginner',duration:'[المدة]',description:''},{id:'crs-2',title:'[اسم الكورس]',status:'soon',level:'intermediate',duration:'[المدة]',description:''},{id:'crs-3',title:'[اسم الكورس]',status:'soon',level:'beginner',duration:'[المدة]',description:''}]
};
