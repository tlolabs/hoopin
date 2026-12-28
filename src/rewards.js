import { boardFor } from './board.js'
import { occupied } from './occupancy.js'

export const heatRewards = [
  {cost:1, id:'moves', name:'+2 moves'},
  {cost:2, id:'reroll', name:'Saved Reroll'},
  {cost:3, id:'rebound', name:'Offensive Rebound'},
  {cost:4, id:'shield', name:'Red Penalty Shield'},
  {cost:5, id:'mvp', name:'MVP Wild Card'},
]
export const MAX_HEAT = 5
export const GOLDEN_COUNT = 3
export const goldenCards = [
  {id:'touch',name:'Golden Touch',description:'Activate before a regular shot. Your next made three counts as two baskets toward your goal. Miss and it stays active until you score.'},
  {id:'pass',name:'Courtside Pass',description:'Instead of rolling, jump to any other 3PT spot and shoot. If someone is there, swap places with them.'},
  {id:'clean',name:'Clean Slate',description:'Clear all your active red penalties, including doubled goals. Keep your progress. Lost credits stay lost.'},
  {id:'fire',name:'On Fire',instant:true,description:'Your Heat Meter fills to five flames immediately. Spend them on any Heat reward.'},
  {id:'perfect',name:'Perfect Play',description:'Instead of rolling, choose exactly 1 to 12 moves. Your next roll keeps its bonuses and penalties.'},
  {id:'ticket',name:'Golden Ticket',description:'Claim one missing red or orange credit without drawing a card. This also counts toward a doubled goal.'},
]

// Pick once per match. The save keeps only the unclaimed positions.
export function initialGolden(g, random=Math.random) {
  const open=[], golden=[]
  const board=boardFor(g.players.length)
  for (const n of board.keys()) {
    if (board[n]==='yellow' && !g.spent.includes(n) && !occupied(g,n)) open.push(n)
  }
  while (golden.length<GOLDEN_COUNT && open.length) {
    golden.push(open.splice(Math.floor(random()*open.length),1)[0])
  }
  return golden
}
