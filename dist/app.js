'use strict';
(() => {
 const $ = (s, root = document) => root.querySelector(s);
 const $$ = (s, root = document) => [...root.querySelectorAll(s)];
 const money = new Intl.NumberFormat('en-US', {style:'currency',currency:'USD',maximumFractionDigits:0});
 const exactMoney = new Intl.NumberFormat('en-US', {style:'currency',currency:'USD',minimumFractionDigits:2});
 const compactMoney = new Intl.NumberFormat('en-US', {style:'currency',currency:'USD',notation:'compact',maximumFractionDigits:0});
 const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

 // Illustrative paths and figures; the concept has no connection to live markets.
 const ranges = {
  '1W': {change:'+$1,247.31 (1.01%)',period:'past week',labels:['Mon','Tue','Wed','Thu','Fri','Sun'],values:[113,109,115,98,102,87,91,85,100,79,83,60,67,45,50,37,45,21]},
  '1M': {change:'+$4,392.18 (3.65%)',period:'past month',labels:['Week 1','','Week 2','','Week 3','Week 4'],values:[131,117,125,114,100,103,113,92,82,88,79,94,70,63,66,45,52,21]},
  '3M': {change:'+$8,136.42 (6.99%)',period:'past 3 months',labels:['Oct','','Nov','','','Dec'],values:[145,137,122,129,111,121,104,98,112,90,93,73,82,55,60,38,45,21]},
  '6M': {change:'+$12,864.58 (11.52%)',period:'past 6 months',labels:['Jul','Aug','Sep','Oct','Nov','Dec'],values:[151,148,135,141,121,130,113,121,98,106,88,94,74,81,61,69,43,21]},
  '1Y': {change:'+$18,642.42 (17.60%)',period:'past year',labels:['Jan','Mar','May','Jul','Sep','Dec'],values:[150,154,143,148,129,134,139,115,125,111,117,101,109,103,86,95,78,82,73,89,61,68,51,57,34,41,28,35,18,21]},
  'ALL': {change:'+$39,582.80 (46.57%)',period:'all time',labels:['2021','2022','2023','2024','2025','2026'],values:[166,158,162,149,154,137,144,151,126,118,130,113,123,108,91,100,82,89,71,76,57,65,43,48,30,21]}
 };
 let currentRange='1Y';
 let chartIndex=0;
 function drawRange(key) {
  currentRange=key;
  const data=ranges[key];
  const points=data.values.map((y,i)=>[i*600/(data.values.length-1),y]);
  const path=points.map(([x,y],i)=>`${i?'L':'M'}${x.toFixed(1)} ${y}`).join(' ');
  $('#chart-line').setAttribute('d',path);
  $('#chart-area').setAttribute('d',`${path} L600 190 L0 190 Z`);
  $('#chart-dot').setAttribute('cx','600');
  $('#chart-dot').setAttribute('cy',String(points.at(-1)[1]));
  $('#portfolio-change').textContent=data.change;
  $('#period-label').textContent=data.period;
  $$('.chart-months span').forEach((span,i)=>span.textContent=data.labels[i]);
  $$('[data-range]').forEach(button=>{const active=button.dataset.range===key;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
  $('#chart-tooltip').hidden=true;
  $('#chart-crosshair').setAttribute('visibility','hidden');
  $('.portfolio-chart').setAttribute('aria-label',`Illustrative portfolio growth, ${data.period}: ${data.change}. Use left and right arrow keys to inspect sample values.`);
  if(!reducedMotion.matches){$('#chart-line').animate([{opacity:.15},{opacity:1}],{duration:350,easing:'ease-out'});}
 }
 function inspectChart(index) {
  const values=ranges[currentRange].values;
  chartIndex=Math.min(values.length-1,Math.max(0,index));
  const x=chartIndex*600/(values.length-1);
  const value=124582.8-(values[chartIndex]-values.at(-1))*120;
  const crosshair=$('#chart-crosshair');
  crosshair.setAttribute('x1',String(x));crosshair.setAttribute('x2',String(x));crosshair.setAttribute('visibility','visible');
  const tooltip=$('#chart-tooltip');tooltip.hidden=false;tooltip.textContent=`Sample value · ${exactMoney.format(value)}`;
  tooltip.style.left=`${Math.max(20,Math.min(79,x/600*92))}%`;
  $('.portfolio-chart').setAttribute('aria-label',`Sample portfolio point ${chartIndex+1} of ${values.length}: ${exactMoney.format(value)}. Use left and right arrow keys to explore.`);
 }
 $$('[data-range]').forEach(button=>button.addEventListener('click',()=>drawRange(button.dataset.range)));
 $('.portfolio-chart').addEventListener('pointermove',event=>{if(event.pointerType==='touch')return;const rect=event.currentTarget.getBoundingClientRect();inspectChart(Math.round((event.clientX-rect.left)/rect.width*(ranges[currentRange].values.length-1)));});
 $('.portfolio-chart').addEventListener('pointerleave',()=>{$('#chart-tooltip').hidden=true;$('#chart-crosshair').setAttribute('visibility','hidden');});
 $('.portfolio-chart').addEventListener('keydown',event=>{if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();inspectChart(chartIndex+(event.key==='ArrowRight'?1:-1));}if(event.key==='Escape'){$('#chart-tooltip').hidden=true;$('#chart-crosshair').setAttribute('visibility','hidden');}});
 $('.portfolio-chart').addEventListener('blur',()=>{$('#chart-tooltip').hidden=true;$('#chart-crosshair').setAttribute('visibility','hidden');});
 drawRange('1Y');

 const holdings=[{symbol:'A',name:'Apple',ticker:'AAPL',amount:24890,change:'+12.84%'},{symbol:'W',name:'World Equity ETF',ticker:'WORLD',amount:59826.30,change:'+20.13%'},{symbol:'B',name:'Bond allocation',ticker:'BONDS',amount:39866.50,change:'+5.24%'}];
 $('#dashboard-holdings').innerHTML=holdings.map(item=>`<div class="dashboard-holding"><span class="asset-logo">${item.symbol}</span><div><strong>${item.name}</strong><small>${exactMoney.format(item.amount)}</small></div><span class="holding-return">${item.change}</span></div>`).join('');
 function showHoldings(query='') {
  const items=holdings.filter(item=>`${item.name} ${item.ticker}`.toLowerCase().includes(query.toLowerCase().trim()));
  $('#all-holdings').innerHTML=items.length?items.map(item=>`<div class="full-holding"><span class="asset-logo">${item.symbol}</span><div><strong>${item.name}</strong><small>${item.ticker} · Sample holding</small></div><div><strong>${exactMoney.format(item.amount)}</strong><small>${item.change}</small></div></div>`).join(''):'<p class="empty-holdings">No sample investments match your search.</p>';
 }
 showHoldings();
 $('#holdings-search').addEventListener('input',event=>showHoldings(event.target.value));
 $$('[data-view]').forEach(button=>button.addEventListener('click',()=>{
  const view=button.dataset.view;
  ['overview','holdings','activity'].forEach(name=>$(`#${name}-panel`).hidden=name!==view);
  $('#app-view-title').textContent=({overview:'Overview',holdings:'Investments',activity:'Activity'})[view];
  $$('.app-navigation [data-view]').forEach(tab=>{const active=tab.dataset.view===view;tab.classList.toggle('active',active);tab.setAttribute('aria-pressed',String(active));});
 }));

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
  ['monthly','years'].forEach(id=>{const input=$(`#${id}`);const progress=(Number(input.value)-Number(input.min))/(Number(input.max)-Number(input.min))*100;input.style.background=`linear-gradient(to right,#a9d8fb ${progress}%,#29455f ${progress}%)`;input.setAttribute('aria-valuetext',id==='monthly'?`${money.format(monthly)} per month`:`${years} years`);});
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
