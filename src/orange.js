import {activePenalties, clearPenalty, creditBasket, goals, givePower, powerNames, usePower} from './effects.js'
import {canRewind, rewind, swap} from './occupancy.js'
import {spotNames as spots} from './board.js'

// Card numbers are stable across saves. Movement rewards always apply to
// the recipient’s next movement roll, even if the challenge ends their turn.
export const orangeCards = [
  ['Buzzer Beater', 'One three before the buzzer. Make it for 3 extra moves or lose 3 moves on a miss.'],
  ['Heat Check', 'Take two threes. Make both for a basket toward your goal (or 4 extra moves if complete). Split them to break even. Miss both and retrace 2 steps.'],
  ['Jump Ball', 'Roll one die each. The higher roll earns 3 extra moves. The lower roll loses 3 moves. Reroll ties.'],
  ['Lucky Seven', 'Roll two dice. You may reroll one die once. Total 7 for a saved reroll or retrace 1 step.'],
  ['Double or Nothing', 'Take 2 extra moves or shoot a three for 6 extra moves. Miss and retrace 2 steps.'],
  ['Pass the Rock', 'Pick another player to take their next turn early. Regular turn order resumes afterward.'],
  ['Alley-Oop', 'Roll one die. Your partner shoots a three. Both gain the roll in extra moves on a make or retrace 2 steps on a miss.'],
  ['Block Party', 'Predict whether two dice total odd or even. Get it right for a red penalty shield or retrace 2 steps.'],
  ['Fast Break', 'Roll up to three times. Each 2–6 adds 2 moves. Stop and bank them before a 1 wipes them out and sends you back 2 steps.'],
  ['Three-Point Shootout', 'Three attempts each. The winner earns a basket toward their goal (or 4 extra moves if complete). The loser retraces 3 steps. Ties break even.'],
  ['Triple Threat', 'Roll three dice. Triples earn a shield. A pair lets you set one future die to any face. No match sends you back 2 steps.'],
  ['Coach’s Challenge', 'Make a three to remove one active red penalty. If you have none, earn 4 extra moves. Miss and retrace 2 steps.'],
  ['Silence the Crowd', 'The shooter gains 4 moves for making the three or loses 2 for missing. Everyone else predicts the shot. Each correct prediction earns 2 extra moves.'],
  ['Floor General', 'Predict whether the second die will be higher or lower. A correct call earns Early Stop. A wrong call sends you back 2 steps. Reroll ties.'],
  ['Twenty-One', 'Roll until at least 17. Stop at 17–20 for 3 extra moves. Hit 21 for a basket (or 6 moves if complete). Go over and retrace 3 steps.'],
  ['Pickpocket', 'Make a three to steal a saved power-up. Miss and your opponent gets 3 extra moves. If nobody has a power-up, play for a saved reroll.'],
  ['Around the World', 'Make five threes around the arc. Each earns 1 move. After a miss, bank your moves or try again. Miss the retry to lose the bonus and retrace 2 steps. Finish all five for a shield too.'],
  ['Shot Clock Violation', 'Start at 24. Take turns subtracting one or two dice. Hit zero for 5 extra moves. Go below zero to lose 3 moves.'],
  ['From Downtown!', 'One half-court shot. Make it for 2 baskets (or a shield if complete). Miss to lose 2 moves.'],
  ['Starting Five', 'Roll five dice and reroll duplicates up to twice. Five unique numbers earn a shield, four earn 3 moves, three break even, and fewer cost 3 moves.'],
  ['Lockdown Defense', 'The attacker secretly drives left or right. The defender predicts the lane. A match scores a stop, otherwise the attacker scores. First to two earns a reroll. The loser loses 2 moves.'],
  ['And One!', 'Make a three for a basket (or 3 moves if complete), then shoot a free throw for a saved reroll. Miss the three and retrace 2 steps.'],
  ['Offensive Rebound', 'Roll doubles within three tries to earn a saved third shooting attempt. Fail and lose 1 move.'],
  ['Hero Ball', 'Secretly choose Pass or Shoot. Two passes earn 3 moves each. A lone shooter earns 5 and the passer gets nothing. Two shooters lose 3 each.'],
  ['Nothing But Net', 'One random spot. Swish for a basket (or 4 moves if complete) plus a reroll. A rim or bank make earns 2 moves. Miss and retrace 2 steps.'],
  ['Crossover', 'Roll one die each. High roll chooses to swap positions or take 3 extra moves. Reroll ties. No new cards from a swap.'],
  ['Sixth Man', 'Roll six dice. Three or more sixes earn a shield and reroll, two earn a shield, one earns 3 moves. No sixes sends you back 2 steps.'],
  ['Draft Night', 'Draft two dice each from five. Closest to 7 gains 4 moves. The loser retraces 2 steps. Tie for 1 extra move each.'],
  ['One and One', 'Make a free throw for 2 extra moves and a second attempt for Early Stop. Miss the first and retrace 2 steps.'],
  ['Money Ball', 'Pick a Money Ball among three spots. Make it for 5 moves plus 1 for each other make. Miss it and lose the whole bonus.'],
  ['Trade Deadline', 'Trade steps for one power-up or keep your position. You must be able to retrace the full distance.'],
  ['All-Star Weekend', 'Shoot one free throw each. If everyone scores, all earn a reroll. If at least half score, all gain 2 moves. Otherwise all lose 2 moves.'],
  ['Ice the Shooter', 'An opponent picks your spot. Shoot with all guides off. Make it for a shield or give your opponent 3 extra moves.'],
  ['Triple-Double', 'Roll six dice. Hold pairs and reroll singles up to twice. Three pairs earn a shield and 3 moves, two earn a reroll, one breaks even, none sends you back 2 steps.'],
  ['Shot Selection', 'Take one shot. A free throw earns 2 moves, a three-pointer earns 4, and a half-court shot earns 8. Miss and retrace half the reward.'],
  ['Knockout', 'One free throw each per round. A miss eliminates you unless everyone misses. After 3 straight rounds without an elimination, a random draw picks a winner from those left. The winner earns a shield and 4 extra moves.'],
  ['No-Look Pass', 'Without talking, pick the same lane. Match first try for Early Stop each, second try for 3 extra moves each. Miss twice and both retrace 2 steps.'],
  ['The Bank Is Open', 'Call glass. Bank in a three for Move Bank. Any other make earns 2 extra moves. Miss and retrace 2 steps.'],
  ['Pick and Roll', 'Call a number. Your partner chooses how many dice to roll. Any die showing your number wins the chosen reward for both of you. No match sends you both back 2 steps.'],
  ['MVP Challenge', 'Shoot a free throw, a three-pointer and a half-court shot. Make all three for an MVP Wild Card, two for a reroll or one for 2 extra moves. Miss all three and retrace 3 steps.'],
].map(([name,description]) => ({name,description}))

const arc = [0,1,2,3,4]
const total = values => values.reduce((n,v) => n + v, 0)
const plural = (n,word) => n+' '+word+(n===1?'':'s')
const options = (...labels) => labels.map((label,i) => [i,label])
const positions = ids => ids.map(id => [id,spots[id]])
const hasPower = p => Object.keys(powerNames).some(id => p.powers[id]>0)

// A challenge pauses at each decision or shot. Replay the short log of
// responses and random draws to rebuild the same prompt after a reload.
// Only the final result contains effects. Nothing mutates during replay.
function* play(g,id,random) {
  const a=g.active, players=g.players, p=players[a]
  const order=players.map((_,i)=>(i+a)%players.length).filter(i=>!players[i].finished)
  const others=order.filter(i=>i!==a)
  const rivals=others.filter(i=>!p.team || players[i].team!==p.team)
  const opponents=rivals.length?rivals:others
  const name=i=>players[i].name
  const pick=list=>list[Math.floor(random()*list.length)]
  const playerOptions=list=>list.map(i=>[i,name(i)])
  let dice=[]

  function* ask(text,pairs,privacy) {
    const value=yield {text,choices:pairs.map(([value,label])=>({value,label})),dice,privacy}
    dice=[]
    return value
  }
  // Only a locked answer enters the log. Readiness and drafts live entirely
  // in the current handoff, so replay can never reopen someone's selection.
  function* secret(player,text,choices,round=1) {
    return yield* ask(text,choices,{stage:'pick',player,round})
  }
  function* reveal(round,text,rows,again=false) {
    yield* ask('Ready to Reveal',[['reveal','Reveal Results']],{stage:'ready',round})
    const privacy={stage:'results',round,rows}
    if (again) {
      yield* ask(text,[['continue','Continue']],privacy)
      return
    }
    // Settlement is deferred like every other card effect. Save the actual
    // result of each effect (including a blocked rewind) with its player.
    return {...finish(text,()=>{
      privacy.rows=rows.map(({effect,...row})=>({...row,reward:effect?.({compact:true}) ?? 'No change'}))
    }),privacy}
  }
  function* roll(n,text) {
    yield* ask(text,options(n===1?'Roll 1 die':'Roll '+n+' dice'))
    return throwDice(n)
  }
  function throwDice(n) {
    dice=Array.from({length:n},()=>1+Math.floor(random()*6))
    return dice
  }
  function* shot(spot=2,player=a,prompt='',blind=false,privacy) {
    const result=yield {shot:{player,spot,blind},choices:[],dice,privacy,
      text:[prompt,name(player)+' · '+spots[spot]].filter(Boolean).join('\n')}
    dice=[]
    return result
  }
  function* partner(text='Pick a partner.',list=others) {
    return yield* ask(text,playerOptions(list))
  }
  const rival=()=>partner('Choose your opponent.',opponents)
  const finish=(text,...effects)=>({text,dice,effects})
  const bonus=(n,i=a)=>({compact}={})=>{
    players[i].bonus+=n
    if(compact) return (n>0?'+':'−')+plural(Math.abs(n),'move')+' next roll'
    return name(i)+' '+(n>0?'gains ':'loses ')+plural(Math.abs(n),'move')+' next roll.'
  }
  const back=(n,i=a)=>({compact}={})=>{
    const moved=rewind(g,players[i],n)
    if(compact) return moved?'Back '+plural(moved,'step'):'Stayed put'
    return moved ? name(i)+' retraced '+plural(moved,'step')+'.' : name(i)+' stays put.'
  }
  const power=(key,i=a)=>({compact}={})=>{
    givePower(players[i],key)
    if(compact) return powerNames[key]
    return name(i)+' earned '+powerNames[key]+'.'
  }
  const basket=(fallback,i=a,count=1)=>()=>{
    const q=players[i],target=goals(q).makes
    if(q.makes>=target) return typeof fallback==='number'?bonus(fallback,i)():power(fallback,i)()
    let added=0
    for(let n=0;n<count && q.makes<target;n++) if(creditBasket(q)) added++
    return added?name(i)+' earned '+plural(added,'basket')+' ('+q.makes+'/'+target+').':
      name(i)+' had a basket waved off.'
  }
  const both=(j,fn,arg)=>[fn(arg),fn(arg,j)]
  const group=(fn,arg)=>order.map(i=>fn(arg,i))

  // Keep a lone remaining teammate's match playable without recruiting
  // someone who has already crossed Finish.
  if (!others.length && [3,6,7,10,21,24,26,28,33,37,39].includes(id))
    return finish('No other player is still on court. Take a saved reroll instead.',power('reroll'))

  switch (id) {
    case 1: {
      const {made}=yield* shot()
      return finish(made?'Beat the buzzer!':'Time’s up!',bonus(made?3:-3))
    }
    case 2: {
      const first=yield* shot(2,a,'Shot 1 of 2')
      const second=yield* shot(2,a,(first.made?'Made':'Missed')+' the first. Shot 2 of 2')
      if(first.made && second.made) return finish('Two for two!',basket(4))
      return first.made || second.made ? finish('One for two. No change.') : finish('Both missed.',back(2))
    }
    case 3:
    case 26: {
      const j=yield* rival()
      let tie=''
      for (;;) {
        const [x]=yield* roll(1,tie+name(a)+' rolls first.')
        const [y]=yield* roll(1,name(a)+' rolled '+x+'. '+name(j)+' rolls next.')
        dice=[x,y]
        if(x===y) { tie='Tied at '+x+'. Roll again. '; continue }
        const [w,l]=x>y?[a,j]:[j,a]
        const result=name(w)+' wins '+Math.max(x,y)+' to '+Math.min(x,y)+'.'
        if(id===3) return finish(result,bonus(3,w),bonus(-3,l))
        const change=yield* ask(result+' '+name(w)+', choose your reward.',options('Take 3 moves','Swap positions'))
        if(!change) return finish('Positions unchanged.',bonus(3,w))
        return finish('Crossover!',()=>{
          swap(g,p,players[j])
          return name(a)+' and '+name(j)+' switched positions.'
        })
      }
    }
    case 4: {
      const pair=yield* roll(2,'Aim for a total of 7.')
      if(total(pair)!==7) {
        const i=yield* ask('Total '+total(pair)+'. Reroll one die?',[[0,'First die · '+pair[0]],[1,'Second die · '+pair[1]],[-1,'Keep both']])
        if(i>=0) pair[i]=throwDice(1)[0]
        dice=pair
      }
      return total(pair)===7 ? finish('Lucky seven!',power('reroll')) : finish('Total '+total(pair)+'.',back(1))
    }
    case 5: {
      const risk=yield* ask('Play it safe or go for more?',options('Take 2 moves','Shoot for 6'))
      if(!risk) return finish('Played it safe.',bonus(2))
      return (yield* shot()).made ? finish('Big finish!',bonus(6)) : finish('Missed.',back(2))
    }
    case 6: {
      const eligible=others.filter(i=>!players[i].skip && !players[i].playedEarly && i!==g.loanFrom)
      if(!eligible.length) return finish('No eligible turns to move forward. Regular order continues.')
      const j=yield* partner('Who goes next?',eligible)
      return finish(name(j)+' takes the next turn early.',()=>{ g.passTo=j })
    }
    case 7: {
      const j=yield* partner()
      const [n]=yield* roll(1,'Roll to set the size of your shared bonus.')
      const result=yield* shot(2,j,'Shoot for '+plural(n,'extra move')+' each.')
      return result.made ? finish('Alley-oop!',...both(j,bonus,n)) : finish('Missed the lob.',...both(j,back,2))
    }
    case 8: {
      const prediction=yield* ask('Call the total before rolling.',options('Even','Odd'))
      const sum=total(throwDice(2))
      return finish('Total '+sum+'.',sum%2===prediction?power('shield'):back(2))
    }
    case 9: {
      for(let n=0;n<3;n++) {
        if(!n) yield* ask('Start your break.',options('Roll 1 die'))
        else if(yield* ask('You have '+(n*2)+' moves. Keep going?',options('Roll again','Bank '+(n*2)+' moves')))
          return finish('Bonus secured.',bonus(n*2))
        if(throwDice(1)[0]===1) return finish('Turnover! Bonus lost.',back(2))
      }
      return finish('Three clean rolls!',bonus(6))
    }
    case 10: {
      const j=yield* rival()
      const scores=[0,0]
      for(const who of [0,1]) {
        for(let n=0;n<3;n++) {
          const prompt=(who?name(a)+' made '+scores[0]+'/3. ':'')+'Shot '+(n+1)+' of 3 · '+scores[who]+' made'
          if((yield* shot(2,who?j:a,prompt)).made) scores[who]++
        }
      }
      const score=name(a)+' '+scores[0]+' – '+scores[1]+' '+name(j)+'.'
      if(scores[0]===scores[1]) return finish(score+' Tie. No change.')
      const [w,l]=scores[0]>scores[1]?[a,j]:[j,a]
      return finish(score,basket(4,w),back(3,l))
    }
    case 11: {
      const faces=new Set(yield* roll(3,'Look for a pair or triple.'))
      if(faces.size===1) return finish('Three of a kind!',power('shield'))
      return faces.size===2 ? finish('Pair!',power('change')) : finish('No match.',back(2))
    }
    case 12: {
      if(!(yield* shot()).made) return finish('Call stands.',back(2))
      const active=activePenalties(p)
      if(!active.length) return finish('No penalties to clear.',bonus(4))
      const key=yield* ask('Which penalty do you want removed?',active.map(t=>[t.id,t.name]))
      return finish('Call overturned!',()=>{
        clearPenalty(p,key)
        return active.find(t=>t.id===key).name+' removed.'
      })
    }
    case 13: {
      const votes=[],calls=options('Miss','Make')
      for(const j of others) votes.push(yield* secret(j,'Will '+name(a)+' score?',calls))
      const handoff=others.length?{stage:'shot',player:a}:undefined
      const {made}=yield* shot(2,a,'',false,handoff)
      if(!others.length) return finish(made?'Made!':'Missed.',bonus(made?4:-2))
      const rows=others.map((player,i)=>{
        const win=votes[i]===Number(made)
        return {player,choice:calls[votes[i]][1],win,outcome:win?'Correct':'Incorrect',effect:win?bonus(2,player):null}
      })
      const correct=rows.filter(row=>row.win).length
      rows.unshift({player:a,choice:'Shooter',win:made,outcome:made?'Made':'Missed',effect:bonus(made?4:-2)})
      return yield* reveal(1,(made?'Made! ':'Missed! ')+correct+' of '+others.length+' correct',rows)
    }
    case 14: {
      const [first]=yield* roll(1,'Roll your first die.')
      const higher=yield* ask('First die is '+first+'. Call the next roll.',options('Lower','Higher'))
      let second=throwDice(1)[0]
      while(second===first) [second]=yield* roll(1,'Tied at '+first+'. Keep your '+(higher?'higher':'lower')+' call and reroll.')
      dice=[first,second]
      return (second>first)===!!higher ? finish('Correct call!',power('stop')) : finish('Wrong call.',back(2))
    }
    case 15: {
      let sum=0
      while(sum<21) {
        if(sum<17) yield* ask('Total '+sum+'. Roll to reach at least 17.',options('Roll 1 die'))
        else if(yield* ask('Total '+sum+'. Stop or risk another roll?',options('Roll again','Bank 3 moves')))
          return finish('Stopped at '+sum+'.',bonus(3))
        sum+=throwDice(1)[0]
      }
      return sum===21 ? finish('Twenty-one!',basket(6)) : finish('Bust at '+sum+'.',back(3))
    }
    case 16: {
      const targets=others.filter(i=>hasPower(players[i]))
      const j=targets.length ? yield* partner('Pick someone with a saved power-up.',targets) :
        others.length ? yield* partner('No saved powers. Choose who gains 3 moves on a miss.') : null
      const result=yield* shot(2,a,targets.length?'Steal from '+name(j)+'.':'Shoot for a saved reroll.')
      if(!result.made) return j===null?finish('Missed. No reward.'):finish('Missed the steal.',bonus(3,j))
      if(!targets.length) return finish('Made!',power('reroll'))
      const key=yield* ask('Which power will you take from '+name(j)+'?',
        Object.entries(powerNames).filter(([k])=>players[j].powers[k]>0))
      return finish('Steal!',()=>{ usePower(players[j],key) },power(key))
    }
    case 17: {
      for(const spot of arc) {
        const progress='Spot '+(spot+1)+' of 5 · '+spot+' made'
        if((yield* shot(spot,a,progress)).made) continue
        const retry=yield* ask('Missed. Keep '+plural(spot,'move')+' or try this spot again?',options('Bank bonus','Second chance'))
        if(!retry) return spot?finish('Bonus secured.',bonus(spot)):finish('No bonus this time.')
        if(!(yield* shot(spot,a,'Second chance · '+progress)).made) return finish('Second miss. Bonus lost.',back(2))
      }
      return finish('All five spots!',bonus(5),power('shield'))
    }
    case 18: {
      let clock=24
      for(let turn=0;;turn++) {
        const i=order[turn%order.length]
        const n=yield* ask('Clock '+clock+' · '+name(i)+', choose how many dice to roll.',[[1,'One die'],[2,'Two dice']])
        clock-=total(throwDice(n))
        if(clock<=0) return clock===0?finish('Right on the buzzer!',bonus(5,i)):finish('Clock violation!',bonus(-3,i))
      }
    }
    case 19:
      return (yield* shot(6)).made ? finish('From downtown!',basket('shield',a,2)) : finish('Missed.',bonus(-2))
    case 20:
    case 34: {
      const lineup=id===20, count=lineup?5:6
      let held=[]
      for(let n=0;n<3;n++) {
        if(!n) yield* ask(lineup?'Collect five different numbers.':'Collect three pairs.',options('Roll '+count+' dice'))
        else {
          const prompt=lineup?plural(held.length,'unique number'):plural(held.length/2,'pair')
          const more='Reroll '+(lineup?'duplicates':'singles')
          const hand=dice
          if(yield* ask(prompt+' held · '+plural(3-n,'reroll')+' left.',options(more,'Keep dice'))) {
            dice=hand
            break
          }
        }
        const hand=held.concat(throwDice(count-held.length)).sort((a,b)=>a-b)
        dice=hand
        if(lineup) held=[...new Set(hand)]
        else {
          held=[]
          for(let i=0;i<hand.length-1;i++) {
            if(hand[i]===hand[i+1]) { held.push(hand[i],hand[i+1]); i++ }
          }
        }
        if(held.length===count) break
      }
      if(!lineup) {
        if(held.length===6) return finish('Triple-double!',power('shield'),bonus(3))
        if(held.length===4) return finish('Two pairs!',power('reroll'))
        return held.length?finish('One pair. No change.'):finish('No pairs.',back(2))
      }
      if(held.length===5) return finish('Five unique numbers!',power('shield'))
      if(held.length===4) return finish('Four unique numbers!',bonus(3))
      return held.length===3?finish('Three unique numbers. No change.'):finish('Short lineup.',bonus(-3))
    }
    case 21: {
      const j=yield* rival(),lanes=options('Left','Right')
      let stops=0,drives=0
      for(let round=1;;round++) {
        const score=name(a)+' '+stops+' – '+drives+' '+name(j)
        const drive=yield* secret(j,score+'. Pick a drive.',lanes,round)
        const guard=yield* secret(a,score+'. Defend a lane.',lanes,round)
        const stop=drive===guard
        if(stop) stops++
        else drives++
        const again=stops<2 && drives<2
        const result=name(stop?a:j)+(again?(stop?' gets the stop!':' scores!'):' wins!')+
          ' '+name(a)+' '+stops+' – '+drives+' '+name(j)
        const rows=[
          {player:j,choice:'Drive '+lanes[drive][1],win:!stop,outcome:stop?'Stopped':'Scored'},
          {player:a,choice:'Guard '+lanes[guard][1],win:stop,outcome:stop?'Stop':'Beaten'},
        ]
        if(!again) {
          for(const row of rows) row.effect=row.win?power('reroll',row.player):bonus(-2,row.player)
        }
        const final=yield* reveal(round,result,rows,again)
        if(final) return final
      }
    }
    case 22: {
      if(!(yield* shot()).made) return finish('Missed the three.',back(2))
      const {made}=yield* shot(5,a,'Three made! Shoot for a saved reroll.')
      return made?finish('And one!',basket(3),power('reroll')):finish('Missed the free throw. The three stands.',basket(3))
    }
    case 23: {
      for(let n=1;n<=3;n++) {
        const [x,y]=yield* roll(2,'Try for doubles · Roll '+n+' of 3')
        if(x===y) return finish('Doubles! Save a third shot for a regular shooting turn.',power('rebound'))
      }
      return finish('No doubles.',bonus(-1))
    }
    case 24: {
      const j=yield* partner(),plays=options('Pass','Shoot')
      const first=yield* secret(a,'Pass or shoot?',plays)
      const second=yield* secret(j,'Pass or shoot?',plays)
      const same=first===second
      const text=same?(first?'Both shot!':'Both passed!'):name(first?a:j)+' takes the shot!'
      return yield* reveal(1,text,[a,j].map((player,i)=>{
        const play=i?second:first
        const moves=same?(play?-3:3):(play?5:0)
        return {player,choice:plays[play][1],win:moves>0,outcome:moves>0?'Win':moves?'Loss':'No bonus',
          effect:moves?bonus(moves,player):null}
      }))
    }
    case 25: {
      const result=yield* shot(pick(arc))
      if(!result.made) return finish('Missed.',back(2))
      return result.swish?finish('Swish!',basket(4),power('reroll')):finish('It’s in!',bonus(2))
    }
    case 27: {
      const sixes=(yield* roll(6,'Count the sixes.')).filter(n=>n===6).length
      if(sixes>=3) return finish(sixes+' sixes!',power('shield'),power('reroll'))
      if(sixes===2) return finish('Two sixes!',power('shield'))
      return sixes===1?finish('One six!',bonus(3)):finish('No sixes.',back(2))
    }
    case 28: {
      const j=yield* rival()
      let pool=yield* roll(5,'Draft from five dice. Get as close to 7 as possible.')
      const scores=[0,0]
      for(const who of [0,1,0,1]) {
        const i=who?j:a
        const score=name(a)+' '+scores[0]+' – '+scores[1]+' '+name(j)
        const chosen=yield* ask(score+'. '+name(i)+', pick a die.',pool.map((v,k)=>[k,'Take '+v]))
        scores[who]+=pool[chosen]
        pool=pool.filter((_,k)=>k!==chosen)
        dice=pool
      }
      const score=name(a)+' '+scores[0]+' – '+scores[1]+' '+name(j)+'.'
      const [x,y]=scores.map(n=>Math.abs(n-7))
      dice=[]
      if(x===y) return finish(score+' Tie!',...both(j,bonus,1))
      const [w,l]=x<y?[a,j]:[j,a]
      return finish(score,bonus(4,w),back(2,l))
    }
    case 29: {
      if(!(yield* shot(5)).made) return finish('Missed the first.',back(2))
      const result=yield* shot(5,a,'2 extra moves secured. Shoot for Early Stop.')
      return result.made?finish('Two for two!',bonus(2),power('stop')):finish('One for two.',bonus(2))
    }
    case 30: {
      const pool=[...arc],set=[]
      while(set.length<3) set.push(...pool.splice(Math.floor(random()*pool.length),1))
      const money=yield* ask('Which spot is worth 5 moves?',positions(set))
      let bank=0,hit=false
      for(let i=0;i<set.length;i++) {
        const spot=set[i]
        const prompt='Shot '+(i+1)+' of 3 · '+(spot===money?'Money Ball!':'Regular shot')
        if((yield* shot(spot,a,prompt)).made) {
          if(spot===money) hit=true
          else bank++
        }
      }
      return hit?finish('Money Ball made!',bonus(5+bank)):finish('Missed the Money Ball. No bonus.')
    }
    case 31: {
      const prices={reroll:2,stop:3,shield:5}
      const trades=Object.entries(prices).filter(([,n])=>canRewind(g,p,n))
      const key=yield* ask(trades.length?'Choose a trade.':'No trade is available along your path.',
        [...trades.map(([key,n])=>[key,powerNames[key]+' · '+n+' steps']),['pass','Keep position']])
      return key==='pass'?finish('No trade.'):finish('Deal!',back(prices[key]),power(key))
    }
    case 32: {
      let made=0
      for(const [n,i] of order.entries()) {
        if((yield* shot(5,i,'Player '+(n+1)+' of '+order.length+' · '+made+' made')).made) made++
      }
      const score=made+' of '+order.length+' made.'
      if(made===order.length) return finish(score,...group(power,'reroll'))
      return finish(score,...group(bonus,made*2>=order.length?2:-2))
    }
    case 33: {
      const j=yield* rival()
      const spot=yield* ask(name(j)+', choose where '+name(a)+' must shoot.',positions(arc))
      const result=yield* shot(spot,a,'All aiming guides are off.',true)
      return result.made?finish('Cool under pressure!',power('shield')):finish('Missed.',bonus(3,j))
    }
    case 35: {
      const reward=yield* ask('Choose your shot.',[[2,'Free throw · +2 / −1'],[4,'Three-pointer · +4 / −2'],[8,'Half court · +8 / −4']])
      const spot=reward===2?5:reward===8?6:yield* ask('Pick a three-point spot.',positions(arc))
      return (yield* shot(spot)).made?finish('Made!',bonus(reward)):finish('Missed.',back(reward/2))
    }
    case 36: {
      const win=(i,prefix='')=>finish(prefix+name(i)+' wins!',power('shield',i),bonus(4,i))
      // Older matches can have more than three tied rounds. Replay every
      // saved shot and break ties only when a new shot completes a round.
      const savedShots=g.challenge?.answers?.length ?? 0
      let live=order,previous='',ties=0,shots=0
      for(let round=1;;round++) {
        const survivors=[]
        for(const i of live) {
          const prompt=previous+'Round '+round+' · '+live.length+' shooting · '+survivors.length+' through'
          if((yield* shot(5,i,prompt)).made) survivors.push(i)
          shots++
        }
        if(survivors.length===1) return win(survivors[0])
        ties=!survivors.length || survivors.length===live.length ? ties+1 : 0
        if(ties>=3 && shots>savedShots) return win(pick(live),'Tiebreak draw · ')
        previous=ties>=2?'Another tie triggers a draw. ':!survivors.length?'All missed. Replay! ':''
        if(survivors.length) live=survivors
      }
    }
    case 37: {
      const j=yield* partner(),lanes=options('Left','Center','Right')
      for(let n=1;;n++) {
        const text='Pick a lane without talking.'
        const first=yield* secret(a,text,lanes,n)
        const second=yield* secret(j,text,lanes,n)
        const win=first===second, again=!win && n===1
        const rows=[a,j].map((player,i)=>({
          player,choice:lanes[i?second:first][1],win,outcome:win?'Match':'Miss',
        }))
        if(!again) {
          for(const row of rows) row.effect=!win?back(2,row.player):n===1?power('stop',row.player):bonus(3,row.player)
        }
        const final=yield* reveal(n,win?'Pass complete!':again?'Missed pass. Try once more!':'Two missed passes.',rows,again)
        if(final) return final
      }
    }
    case 38: {
      const spot=yield* ask('Choose your spot.',positions(arc))
      const result=yield* shot(spot)
      if(!result.made) return finish('Missed.',back(2))
      return result.banked?finish('Off the glass!',power('bank')):finish('Made without glass.',bonus(2))
    }
    case 39: {
      const j=yield* partner()
      const target=yield* ask('Call a number.',[1,2,3,4,5,6].map(n=>[n,String(n)]))
      const count=yield* ask(name(j)+', try for a '+target+'. Choose your odds.',
        [[1,'1 die · Shield'],[2,'2 dice · Reroll'],[3,'3 dice · 3 moves']])
      if(!throwDice(count).includes(target)) return finish('No '+target+' rolled.',...both(j,back,2))
      return finish('Matched '+target+'!',...(count===3?both(j,bonus,3):both(j,power,count===1?'shield':'reroll')))
    }
    case 40: {
      let made=0
      for(const [i,spot] of [5,pick(arc),6].entries()) {
        if((yield* shot(spot,a,'Shot '+(i+1)+' of 3 · '+made+' made')).made) made++
      }
      if(made===3) return finish('MVP! Redeem your Wild Card for a saved power.',power('mvp'))
      if(made===2) return finish('Two of three!',power('reroll'))
      return made?finish('One of three.',bonus(2)):finish('Scoreless.',back(3))
    }
  }
}

// Only the response to the current prompt is accepted. Store shot outcomes
// without their animation or raw trajectories and dice without a new seed.
function accepts(prompt,response) {
  if(prompt.shot) return response && ['made','swish','banked'].every(k=>typeof response[k]==='boolean')
  return prompt.choices.some(({value})=>value===response)
}

function replay(g,c,random) {
  let n=0
  const script=play(g,c.id,()=>{
    if(n===c.draws.length) {
      if(!random) throw new Error('Missing random draw in saved challenge')
      c.draws.push(random())
    }
    return c.draws[n++]
  })
  let step=script.next()
  for(const response of c.answers) {
    if(step.done || !accepts(step.value,response)) return null
    step=script.next(response)
  }
  if(n!==c.draws.length) return null
  return step
}

function advance(g,c,random) {
  const step=replay(g,c,random)
  if(!step) return false
  const {shot,dice,text,effects,privacy}=step.value
  if(step.done) {
    const result=[text,...effects.map(apply=>apply())].filter(Boolean).join('\n')
    g.challenge={id:c.id,done:true,played:true,result,dice}
    if(privacy) g.challenge.privacy=privacy
  } else {
    g.challenge={id:c.id,answers:c.answers,draws:c.draws,played:c.answers.length>0,done:false}
    if(privacy || c.privacyVersion) g.challenge.privacyVersion=1
    if(shot) g.challenge.shot=shot
  }
  return true
}

export function startChallenge(g,id,random=Math.random) {
  if(!Number.isInteger(id) || !orangeCards[id-1]) return false
  return advance(g,{id,draws:[],answers:[]},random)
}

export function challengeView(g) {
  const c=g.challenge
  if(c.done) return {text:c.result,choices:[],dice:c.dice,privacy:c.privacy}
  const {text,dice,choices,privacy}=replay(g,c).value
  return {text,dice,choices,privacy,private:privacy?.stage==='pick'}
}

export function choose(g,value,random=Math.random) {
  const c=g.challenge
  if(!c || c.done || c.shot) return false
  return advance(g,{...c,answers:c.answers.concat([value]),draws:c.draws.slice()},random)
}

export function challengeShot(g,result,random=Math.random) {
  const c=g.challenge
  if(!c?.shot || c.done || typeof result?.made!=='boolean') return false
  const outcome={made:result.made,banked:!!result.banked,swish:!!result.swish}
  return advance(g,{...c,answers:c.answers.concat(outcome),draws:c.draws.slice()},random)
}

function validReveal(g,privacy) {
  const {stage,round,rows}=privacy
  if(stage!=='results' || !Number.isInteger(round) || round<1 || !Array.isArray(rows) ||
    rows.length<2 || rows.length>g.players.length) return false
  return rows.every(row=>Number.isInteger(row?.player) && g.players[row.player] &&
    typeof row.win==='boolean' && [row.choice,row.outcome,row.reward].every(s=>typeof s==='string')) &&
    new Set(rows.map(row=>row.player)).size===rows.length
}

export function validChallenge(g) {
  const c=g.challenge
  if(!Number.isInteger(c?.id) || !orangeCards[c.id-1]) return false
  if(c.privacyVersion!=null && c.privacyVersion!==1) return false
  if(c.privacy && (!c.done || !validReveal(g,c.privacy))) return false
  if(c.done===true) return !c.shot && !c.answers && typeof c.result==='string' && Array.isArray(c.dice) &&
    c.dice.length<=6 && c.dice.every(n=>Number.isInteger(n) && n>=1 && n<=6)
  if(c.done!==false || !Array.isArray(c.answers) || !Array.isArray(c.draws) ||
      !c.draws.every(n=>Number.isFinite(n) && n>=0 && n<1)) return false
  try {
    const step=replay(g,c)
    if(!step || step.done) return false
    const {shot,choices}=step.value
    if(!shot) return !c.shot && choices.length>0
    return c.shot?.spot===shot.spot && c.shot.player===shot.player && c.shot.blind===shot.blind
  } catch { return false }
}
