'use strict';
(() => {
 const $ = (s, root = document) => root.querySelector(s);
 const $$ = (s, root = document) => [...root.querySelectorAll(s)];
 const money = new Intl.NumberFormat('en-US', {style:'currency',currency:'USD',maximumFractionDigits:0});
 const compactMoney = new Intl.NumberFormat('en-US', {style:'currency',currency:'USD',notation:'compact',maximumFractionDigits:0});
 const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

 const assetData={
  stocks:{kicker:'A SHARE IN WHAT’S NEXT',title:'Big ideas.<br>Real ownership.',description:'Explore the businesses you believe in. Discover familiar names and fresh perspectives from across the market.',rows:[['A','Apple','AAPL · Technology','$237.49','+1.24%'],['N','NVIDIA','NVDA · Semiconductors','$138.85','+2.37%'],['M','Microsoft','MSFT · Technology','$428.76','+0.86%']]},
  etfs:{kicker:'ONE INVESTMENT. MANY POSSIBILITIES.',title:'A little broader.<br>A lot to explore.',description:'Explore baskets of investments in one place. ETFs offer a way to spread exposure across companies, markets, or themes.',rows:[['V','S&P 500 ETF','Sample · US large-cap equities','$524.18','+0.74%'],['W','World Equity ETF','Sample · Developed markets','$112.36','+0.62%'],['E','Emerging Markets ETF','Sample · Emerging equities','$43.82','+0.93%']]},
  bonds:{kicker:'A DIFFERENT KIND OF BALANCE',title:'Add perspective.<br>Find your balance.',description:'Discover the role fixed income can play in a portfolio. Explore government and corporate bond examples, each with its own risks.',rows:[['T','Treasury Bond Fund','Sample · Government debt','$91.24','+0.18%'],['C','Corporate Bond Fund','Sample · Investment grade','$106.52','+0.24%'],['G','Global Bond Fund','Sample · International bonds','$48.76','+0.12%']]}
 };
 const sparkPaths=['M1 25 7 20 13 22 20 13 27 17 34 9 41 13 48 5 54 9 62 3 73 5','M1 27 8 24 15 26 22 18 29 22 36 11 43 15 50 8 57 13 65 4 73 1','M1 25 9 22 16 24 23 19 30 20 37 15 44 17 51 9 58 11 66 7 73 3'];
 function showAsset(key) {
  const item=assetData[key];
  $('#asset-category').textContent=item.kicker;$('#asset-title').innerHTML=item.title;$('#asset-description').textContent=item.description;
  $('#asset-panel').setAttribute('aria-labelledby',`tab-${key}`);
  $('#market-list').innerHTML=`<div class="market-list-header"><span>Explore ${key==='etfs'?'ETFs':key}</span><span>Sample price / change</span></div>${item.rows.map((row,i)=>`<div class="market-row"><span class="market-logo">${row[0]}</span><div class="market-name"><strong>${row[1]}</strong><small>${row[2]}</small></div><svg viewBox="0 0 75 30" aria-hidden="true"><path d="${sparkPaths[i]}"/></svg><div class="market-price"><strong>${row[3]}</strong><span>${row[4]}</span></div></div>`).join('')}`;
  $$('[data-asset]').forEach(button=>{const active=button.dataset.asset===key;button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;});
 }
 $$('[data-asset]').forEach((button,index,buttons)=>{
  button.addEventListener('click',()=>showAsset(button.dataset.asset));
  button.addEventListener('keydown',event=>{let next;if(event.key==='ArrowRight')next=(index+1)%buttons.length;if(event.key==='ArrowLeft')next=(index+buttons.length-1)%buttons.length;if(event.key==='Home')next=0;if(event.key==='End')next=buttons.length-1;if(next!==undefined){event.preventDefault();showAsset(buttons[next].dataset.asset);buttons[next].focus();}});
 });
 showAsset('stocks');

 let annualRate=6;
 function calculateGrowth() {
  const monthly=Number($('#monthly').value),years=Number($('#years').value),months=years*12,rate=annualRate/100/12;
  const future=monthly*(Math.pow(1+rate,months)-1)/rate;
  const contributed=monthly*months;
  $('#monthly-output').textContent=money.format(monthly);$('#years-output').textContent=`${years} ${years===1?'year':'years'}`;
  $('#future-value').textContent=money.format(future);$('#contributions').textContent=money.format(contributed);$('#growth').textContent=money.format(future-contributed);
  $('#projection-period').textContent=`After ${years} ${years===1?'year':'years'}`;
  $('#growth-mid-year').textContent=`Year ${years/2}`;$('#growth-end-year').textContent=`Year ${years}`;
  $('#calculator-note').textContent=`Illustration assumes a constant ${annualRate}% annual return, compounded monthly, with contributions at month end. Returns are not guaranteed. Taxes, fees, inflation, and market losses are excluded.`;
  ['monthly','years'].forEach(id=>{const input=$(`#${id}`);const progress=(Number(input.value)-Number(input.min))/(Number(input.max)-Number(input.min))*100;input.style.background=`linear-gradient(to right,var(--range-fill) ${progress}%,var(--range-track) ${progress}%)`;input.setAttribute('aria-valuetext',id==='monthly'?`${money.format(monthly)} per month`:`${years} years`);});
  const max=future*1.12;
  $('#growth-axis-max').textContent=compactMoney.format(max);$('#growth-axis-mid').textContent=compactMoney.format(max/2);
  const growthPoints=[],paidPoints=[];
  for(let i=0;i<=60;i++){const elapsed=months*i/60;const value=monthly*(Math.pow(1+rate,elapsed)-1)/rate;const paid=monthly*elapsed;growthPoints.push([i*700/60,235-value/max*230]);paidPoints.push([i*700/60,235-paid/max*230]);}
  const path=points=>points.map(([x,y],i)=>`${i?'L':'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ');
  $('#growth-line').setAttribute('d',path(growthPoints));$('#growth-area').setAttribute('d',`${path(growthPoints)} L700 245 L0 245 Z`);$('#contribution-line').setAttribute('d',path(paidPoints));
  $('#growth-chart').setAttribute('aria-label',`Hypothetical growth at ${annualRate}% annually: ${money.format(monthly)} a month for ${years} years, contributions ${money.format(contributed)}, hypothetical future value ${money.format(future)}. Returns are not guaranteed.`);
 }
 $('#monthly').addEventListener('input',calculateGrowth);$('#years').addEventListener('input',calculateGrowth);
 $$('[data-return]').forEach(button=>button.addEventListener('click',()=>{annualRate=Number(button.dataset.return);$$('[data-return]').forEach(tab=>{const active=tab===button;tab.classList.toggle('active',active);tab.setAttribute('aria-pressed',String(active));});calculateGrowth();}));
 calculateGrowth();

 $$('[data-rhythm]').forEach(button=>button.addEventListener('click',()=>{$$('[data-rhythm]').forEach(tab=>{const active=tab===button;tab.classList.toggle('active',active);tab.setAttribute('aria-pressed',String(active));});$('#rhythm-caption').textContent=({Weekly:'Your next chapter, one week at a time.',Monthly:'Your next chapter, one month at a time.',Quarterly:'Your next chapter, one quarter at a time.'})[button.dataset.rhythm];}));
 $$('.security-points details').forEach(details=>details.addEventListener('toggle',()=>{if(details.open)$$('.security-points details').forEach(other=>{if(other!==details)other.open=false;});}));

 // Content remains visible when JavaScript or motion support is unavailable.
 if(!reducedMotion.matches&&'IntersectionObserver' in window){
  document.documentElement.classList.add('motion-ready');
  const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-visible');observer.unobserve(entry.target);}}),{threshold:.07,rootMargin:'0px 0px -30px 0px'});
  $$('.reveal').forEach(element=>observer.observe(element));
  [$('.hero-eyebrow'),$('#hero-title'),$('.hero-copy>p'),$('.hero-actions'),$('.hero-caption')].forEach((element,i)=>element.animate([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'translateY(0)'}],{duration:700,delay:i*85,easing:'cubic-bezier(.2,.7,.2,1)',fill:'backwards'}));
 }
 let scrollScheduled=false;
 const updateScroll=()=>{scrollScheduled=false;$('.header').classList.toggle('scrolled',window.scrollY>55);if(!reducedMotion.matches&&window.scrollY<1300){$('.hero-atmosphere>img').style.transform=`translateX(-50%) translateY(${Math.min(65,window.scrollY*.07)}px)`;}};
 window.addEventListener('scroll',()=>{if(!scrollScheduled){scrollScheduled=true;requestAnimationFrame(updateScroll);}},{passive:true});updateScroll();
 reducedMotion.addEventListener('change',()=>{if(reducedMotion.matches){document.documentElement.classList.remove('motion-ready');$('.hero-atmosphere>img').style.transform='translateX(-50%)';}});
})();
