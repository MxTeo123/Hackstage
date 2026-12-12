const params=new URLSearchParams(location.search)
if(params.has('friend')){
 const code=document.querySelector('.code')
 if(code)code.textContent='VLAD–NBR'
 if(location.pathname.endsWith('guest.html')){
 document.querySelector('.hero .tag').textContent='VLAD’S CREW / NIBIRU'
 document.querySelector('.hero h1').firstChild.textContent='Vlad invited '
 document.querySelector('main > p').textContent='Your first purchase counts towards Vlad’s crew reward.'
 document.querySelector('.primary').href='joined.html?friend=1'
 }
 if(location.pathname.endsWith('joined.html'))document.querySelector('.hero p').textContent='Vlad’s crew is one friend bigger.'
}
if(params.has('last')){
 document.querySelectorAll('.steps i').forEach((el,i)=>el.classList.toggle('on',i<2))
 document.querySelector('.panel p').textContent='2 of 3 friends'
 document.querySelector('.panel small').textContent='1 more to go'
}
