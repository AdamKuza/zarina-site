import { recipient, cards } from '../catalog.js';
import { drawSky } from './stars.js';

document.querySelector('h1').textContent=recipient;
document.title=recipient+' · Открытки';
const list=document.querySelector('#cards');
const template=document.querySelector('#postcard');
for(const [i,card] of cards.entries()){
 const item=template.content.firstElementChild.cloneNode(true);
 const find=name=>item.querySelector(name);
 const front=find('.front'),back=find('.back'),link=find('.open');
 const path='cards/'+card.id+'/';
 find('img').src=path+card.cover;
 find('.title').textContent=card.title;
 find('.number').textContent='Открытка № '+String(i+1).padStart(2,'0');
 find('.message').textContent=card.message;
 front.setAttribute('aria-label',card.title+' — перевернуть');
 find('.hint').setAttribute('aria-label','Перевернуть открытку «'+card.title+'»');
 link.href=path;
 function flip(){
  const turned=item.classList.toggle('turned');
  front.inert=turned;
  back.inert=!turned;
  find('.hint span').textContent=turned?'К обложке':'Перевернуть';
  (turned?link:front).focus({preventScroll:true});
 }
 front.onclick=find('.reverse').onclick=find('.hint').onclick=flip;
 item.onkeydown=e=>{if(e.key==='Escape'&&!back.inert)flip()};
 list.append(item);
}
drawSky(document.querySelector('#sky'));
