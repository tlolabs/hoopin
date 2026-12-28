extends RefCounted
## Stable card identifiers, appearance palettes and player presets.

const RED := {
	"back": {"name":"Traveling","description":"Retrace your last three steps, even across turns. You won’t draw another card."},
	"start": {"name":"Out of Bounds","description":"Return to Start. Keep your colors and made shots."},
	"skip": {"name":"Benched!","description":"Sit out your next turn."},
	"horizontal": {"name":"Defensive Slides","description":"Move only left or right for the next two rounds."},
	"opponent": {"name":"Ankle Breaker","description":"An opponent chooses your moves for two turns. You still take your own shots."},
	"lowest": {"name":"Three-Second Violation","description":"Roll three dice next time. Move only the number on the lowest die."},
	"teleport": {"name":"Backcourt Violation","description":"Teleport to a random open space in the three rows nearest Start. Already there? Go straight to Start."},
	"waved": {"name":"Basket Waved Off","description":"Lose one made three. If you have none, your next made three won’t count."},
	"turnover": {"name":"Turnover","description":"Roll two dice next turn. An opponent gets the total as a bonus move and keeps their regular turn."},
	"foul": {"name":"Foul Trouble","description":"Roll doubles to get back in and move the full total. After three misses, play resumes on your next turn."},
	"press": {"name":"Full-Court Press","description":"For two turns, each step must move one row toward Start. Your turn stops at the baseline."},
	"technical": {"name":"Technical Foul","description":"Lose your completed orange goal. If unfinished, your next orange landing won’t count. You still play the challenge."},
	"flagrant": {"name":"Flagrant Foul","description":"Draw two different red penalties. Serve conflicting penalties one after the other."},
	"overturned": {"name":"Overturned Call","description":"Your red goal resets, including this landing. Land on red again to earn it back."},
	"pressure": {"name":"Pressure Cooker","description":"To win, sink two consecutive threes in one regular shooting turn, even if you already met your shooting goal."},
	"loose": {"name":"Loose Ball!","description":"On your next movement turn, each step you choose sends you in a random legal direction."},
	"glass": {"name":"Off the Glass!","description":"Make a three off the backboard on a regular shooting turn to qualify. It counts toward your shooting goal."},
	"sprints": {"name":"Sideline Sprints","description":"End a turn on each sideline, in either order. Crossing a sideline doesn’t count. Play each card as usual."},
	"ankle": {"name":"Sprained Ankle","description":"Lose 1 step on each normal roll for the rest of the game. You can always move at least 1 step."},
	"ejected": {"name":"Ejected!","description":"Return to Start and lose all made threes and color credits. You’re back in on your next turn."},
	"overtime": {"name":"Double Overtime","description":"Double a random goal. Keep your progress. Each color and your shooting target can double only once."},
}

const ORANGE := [
	{},
	{"name":"Buzzer Beater","description":"One three before the buzzer. Make it for 3 extra moves or lose 3 moves on a miss."},
	{"name":"Heat Check","description":"Take two threes. Make both for a basket toward your goal (or 4 extra moves if complete). Split them to break even. Miss both and retrace 2 steps."},
	{"name":"Jump Ball","description":"Roll one die each. The higher roll earns 3 extra moves. The lower roll loses 3 moves. Reroll ties."},
	{"name":"Lucky Seven","description":"Roll two dice. You may reroll one die once. Total 7 for a saved reroll or retrace 1 step."},
	{"name":"Double or Nothing","description":"Take 2 extra moves or shoot a three for 6 extra moves. Miss and retrace 2 steps."},
	{"name":"Pass the Rock","description":"Pick another player to take their next turn early. Regular turn order resumes afterward."},
	{"name":"Alley-Oop","description":"Roll one die. Your partner shoots a three. Both gain the roll in extra moves on a make or retrace 2 steps on a miss."},
	{"name":"Block Party","description":"Predict whether two dice total odd or even. Get it right for a red penalty shield or retrace 2 steps."},
	{"name":"Fast Break","description":"Roll up to three times. Each 2–6 adds 2 moves. Stop and bank them before a 1 wipes them out and sends you back 2 steps."},
	{"name":"Three-Point Shootout","description":"Three attempts each. The winner earns a basket toward their goal (or 4 extra moves if complete). The loser retraces 3 steps. Ties break even."},
	{"name":"Triple Threat","description":"Roll three dice. Triples earn a shield. A pair lets you set one future die to any face. No match sends you back 2 steps."},
	{"name":"Coach’s Challenge","description":"Make a three to remove one active red penalty. If you have none, earn 4 extra moves. Miss and retrace 2 steps."},
	{"name":"Silence the Crowd","description":"The shooter gains 4 moves for making the three or loses 2 for missing. Everyone else predicts the shot. Each correct prediction earns 2 extra moves."},
	{"name":"Floor General","description":"Predict whether the second die will be higher or lower. A correct call earns Early Stop. A wrong call sends you back 2 steps. Reroll ties."},
	{"name":"Twenty-One","description":"Roll until at least 17. Stop at 17–20 for 3 extra moves. Hit 21 for a basket (or 6 moves if complete). Go over and retrace 3 steps."},
	{"name":"Pickpocket","description":"Make a three to steal a saved power-up. Miss and your opponent gets 3 extra moves. If nobody has a power-up, play for a saved reroll."},
	{"name":"Around the World","description":"Make five threes around the arc. Each earns 1 move. After a miss, bank your moves or try again. Miss the retry to lose the bonus and retrace 2 steps. Finish all five for a shield too."},
	{"name":"Shot Clock Violation","description":"Start at 24. Take turns subtracting one or two dice. Hit zero for 5 extra moves. Go below zero to lose 3 moves."},
	{"name":"From Downtown!","description":"One half-court shot. Make it for 2 baskets (or a shield if complete). Miss to lose 2 moves."},
	{"name":"Starting Five","description":"Roll five dice and reroll duplicates up to twice. Five unique numbers earn a shield, four earn 3 moves, three break even, and fewer cost 3 moves."},
	{"name":"Lockdown Defense","description":"The attacker secretly drives left or right. The defender predicts the lane. A match scores a stop, otherwise the attacker scores. First to two earns a reroll. The loser loses 2 moves."},
	{"name":"And One!","description":"Make a three for a basket (or 3 moves if complete), then shoot a free throw for a saved reroll. Miss the three and retrace 2 steps."},
	{"name":"Offensive Rebound","description":"Roll doubles within three tries to earn a saved third shooting attempt. Fail and lose 1 move."},
	{"name":"Hero Ball","description":"Secretly choose Pass or Shoot. Two passes earn 3 moves each. A lone shooter earns 5 and the passer gets nothing. Two shooters lose 3 each."},
	{"name":"Nothing But Net","description":"One random spot. Swish for a basket (or 4 moves if complete) plus a reroll. A rim or bank make earns 2 moves. Miss and retrace 2 steps."},
	{"name":"Crossover","description":"Roll one die each. High roll chooses to swap positions or take 3 extra moves. Reroll ties. No new cards from a swap."},
	{"name":"Sixth Man","description":"Roll six dice. Three or more sixes earn a shield and reroll, two earn a shield, one earns 3 moves. No sixes sends you back 2 steps."},
	{"name":"Draft Night","description":"Draft two dice each from five. Closest to 7 gains 4 moves. The loser retraces 2 steps. Tie for 1 extra move each."},
	{"name":"One and One","description":"Make a free throw for 2 extra moves and a second attempt for Early Stop. Miss the first and retrace 2 steps."},
	{"name":"Money Ball","description":"Pick a Money Ball among three spots. Make it for 5 moves plus 1 for each other make. Miss it and lose the whole bonus."},
	{"name":"Trade Deadline","description":"Trade steps for one power-up or keep your position. You must be able to retrace the full distance."},
	{"name":"All-Star Weekend","description":"Shoot one free throw each. If everyone scores, all earn a reroll. If at least half score, all gain 2 moves. Otherwise all lose 2 moves."},
	{"name":"Ice the Shooter","description":"An opponent picks your spot. Shoot with all guides off. Make it for a shield or give your opponent 3 extra moves."},
	{"name":"Triple-Double","description":"Roll six dice. Hold pairs and reroll singles up to twice. Three pairs earn a shield and 3 moves, two earn a reroll, one breaks even, none sends you back 2 steps."},
	{"name":"Shot Selection","description":"Take one shot. A free throw earns 2 moves, a three-pointer earns 4, and a half-court shot earns 8. Miss and retrace half the reward."},
	{"name":"Knockout","description":"One free throw each per round. A miss eliminates you unless everyone misses. After 3 straight rounds without an elimination, a random draw picks a winner from those left. The winner earns a shield and 4 extra moves."},
	{"name":"No-Look Pass","description":"Without talking, pick the same lane. Match first try for Early Stop each, second try for 3 extra moves each. Miss twice and both retrace 2 steps."},
	{"name":"The Bank Is Open","description":"Call glass. Bank in a three for Move Bank. Any other make earns 2 extra moves. Miss and retrace 2 steps."},
	{"name":"Pick and Roll","description":"Call a number. Your partner chooses how many dice to roll. Any die showing your number wins the chosen reward for both of you. No match sends you both back 2 steps."},
	{"name":"MVP Challenge","description":"Shoot a free throw, a three-pointer and a half-court shot. Make all three for an MVP Wild Card, two for a reroll or one for 2 extra moves. Miss all three and retrace 3 steps."},
]

const GOLD := {
	"touch": {"name":"Golden Touch","description":"Activate before a regular shot. Your next made three counts as two baskets toward your goal. Miss and it stays active until you score."},
	"pass": {"name":"Courtside Pass","description":"Instead of rolling, jump to any other 3PT spot and shoot. If someone is there, swap places with them."},
	"clean": {"name":"Clean Slate","description":"Clear all your active red penalties, including doubled goals. Keep your progress. Lost credits stay lost."},
	"fire": {"name":"On Fire","instant":true,"description":"Your Heat Meter fills to five flames immediately. Spend them on any Heat reward."},
	"perfect": {"name":"Perfect Play","description":"Instead of rolling, choose exactly 1 to 12 moves. Your next roll keeps its bonuses and penalties."},
	"ticket": {"name":"Golden Ticket","description":"Claim one missing red or orange credit without drawing a card. This also counts toward a doubled goal."},
}

const HEAT := {
	"moves": {"cost":1,"name":"+2 moves"},
	"reroll": {"cost":2,"name":"Saved Reroll"},
	"rebound": {"cost":3,"name":"Offensive Rebound"},
	"shield": {"cost":4,"name":"Red Penalty Shield"},
	"mvp": {"cost":5,"name":"MVP Wild Card"},
}

const POWERS := {
	"shield": "Red Penalty Shield",
	"reroll": "Saved Reroll",
	"stop": "Early Stop",
	"change": "Change a Die",
	"rebound": "Offensive Rebound",
	"bank": "Move Bank",
	"mvp": "MVP Wild Card",
	"touch": "Golden Touch",
	"pass": "Courtside Pass",
	"clean": "Clean Slate",
	"perfect": "Perfect Play",
	"ticket": "Golden Ticket",
}

const SKINS := [
	{"name":"Light","shine":"#fff1d8","base":"#ffd7b5","shadow":"#d38e74","deep":"#924950"},
	{"name":"Peach","shine":"#ffe4c1","base":"#f4b785","shadow":"#c57052","deep":"#853740"},
	{"name":"Golden","shine":"#ffcf8c","base":"#df9453","shadow":"#ae5733","deep":"#763138"},
	{"name":"Warm brown","shine":"#ed9d66","base":"#c27344","shadow":"#91402c","deep":"#492039"},
	{"name":"Brown","shine":"#cc8254","base":"#975338","shadow":"#693121","deep":"#3e1b2f"},
	{"name":"Deep brown","shine":"#a56546","base":"#6f3929","shadow":"#4c241f","deep":"#2d1922"},
]

const HAIR_COLORS := [
	{"name":"Black","shine":"#4b4766","base":"#242033","shadow":"#151428","deep":"#0e0e1c"},
	{"name":"Brown","shine":"#9a6042","base":"#603421","shadow":"#41202a","deep":"#291323"},
	{"name":"Auburn","shine":"#fe9e51","base":"#c05426","shadow":"#862e21","deep":"#48212a"},
	{"name":"Blond","shine":"#fff3a1","base":"#efb843","shadow":"#c57b23","deep":"#843b21"},
	{"name":"Violet","shine":"#caabff","base":"#9862ed","shadow":"#5833bc","deep":"#29145e"},
]

const COLORS := [
	"#3182ff",
	"#fa4263",
	"#14ca9a",
	"#ab69ff",
	"#ff7a24",
	"#ffd232",
	"#f6f9ff",
	"#25304b",
]

const COLOR_NAMES := [
	"Blue",
	"Red",
	"Green",
	"Purple",
	"Orange",
	"Yellow",
	"White",
	"Midnight",
]

const HAIRSTYLES := {
	"boy": ["curls", "fade", "swoop", "flat_top", "mohawk", "twists"],
	"girl": ["braids", "puffs", "ponytail", "bob", "high_bun", "waves"],
}

const SHOES := [
	"court",
	"high",
	"speed",
	"retro",
]

const PRESETS := [
	{"gender":"boy","skin":3,"hair":"curls","hairColor":0,"uniform":0,"shoes":"high","shoeColor":0},
	{"gender":"girl","skin":1,"hair":"ponytail","hairColor":1,"uniform":1,"shoes":"court","shoeColor":1},
	{"gender":"girl","skin":5,"hair":"puffs","hairColor":0,"uniform":2,"shoes":"speed","shoeColor":5},
	{"gender":"boy","skin":2,"hair":"swoop","hairColor":2,"uniform":3,"shoes":"retro","shoeColor":6},
	{"gender":"girl","skin":4,"hair":"braids","hairColor":0,"uniform":4,"shoes":"high","shoeColor":7},
	{"gender":"boy","skin":1,"hair":"fade","hairColor":3,"uniform":5,"shoes":"speed","shoeColor":0},
	{"gender":"boy","skin":5,"hair":"twists","hairColor":1,"uniform":6,"shoes":"retro","shoeColor":4},
	{"gender":"girl","skin":2,"hair":"high_bun","hairColor":4,"uniform":7,"shoes":"court","shoeColor":3},
	{"gender":"girl","skin":0,"hair":"waves","hairColor":2,"uniform":0,"shoes":"speed","shoeColor":1},
	{"gender":"boy","skin":4,"hair":"flat_top","hairColor":0,"uniform":1,"shoes":"high","shoeColor":5},
]
