export const photo = {
  title: 'Camp Nou from above',
  thumb: 'https://upload.wikimedia.org/wikipedia/commons/f/fc/Camp_Nou_aerial_%28cropped%29.jpg',
  full: 'https://upload.wikimedia.org/wikipedia/commons/f/fc/Camp_Nou_aerial_%28cropped%29.jpg',
  page: 'https://commons.wikimedia.org/wiki/File:Camp_Nou_aerial_(cropped).jpg',
  author: 'Oh-Barcelona.com', license: 'CC BY 2.0', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/',
};

const roles = [
  ['gk','GK',8,50,'Goalkeeper','Offer a reset if the first passing lane closes.'],
  ['lb','LB',24,14,'Left-back','Stay available on the outside; advance only when the pivot and far-side back can cover.'],
  ['lc','CB',22,38,'Left centre-back','Draw the first presser before playing toward the pivot or left-back.'],
  ['rc','CB',22,62,'Right centre-back','Stay behind the ball as an outlet and protect the central channel on a turnover.'],
  ['rb','RB',24,86,'Right-back','Hold on the weak side while the move develops on the left.'],
  ['dm','DM',41,50,'Holding midfielder','Check both shoulders and offer a diagonal outlet. Screen the centre if possession is lost.'],
  ['lm','CM',56,27,'Left interior','Receive in the half-space, between the touchline and the centre. Arrive late for the cutback.'],
  ['rm','CM',56,73,'Right interior','Support the pivot at a different height. Be ready to receive a switch.'],
  ['lw','LW',77,13,'Left winger','Hold the touchline until the pass arrives, then attack the space behind the full-back.'],
  ['st','ST',82,50,'Centre-forward','Pin a centre-back in possession. On loss, curve your press to screen the pass inside.'],
  ['rw','RW',77,87,'Right winger','Stay wide while the ball is on the other side to stretch the opponent’s back line.'],
];
const move = (id,x,y) => ({id,x,y});
const pass = (from,to) => ({from,to});
const zone = (x,y,w,h,label) => ({x,y,w,h,label});

export const diagram = {
  surface:'pitch', title:'Tactics board', provenance:'illustrative',
  caption:'Original coaching diagrams. Positions and routes illustrate a Barcelona-inspired approach, not a real lineup, match or in-game replay.',
  nodes: roles.map(([id,label,x,y,kind,detail]) => ({id,label,x,y,kind,detail})),
  patterns: [
    {title:'Build-up', cue:'Invite pressure on the left centre-back. Find the pivot on the diagonal, then bounce the ball to the left interior. Reset through the keeper if the pivot is marked.', moves:[move('lc',25,36),move('dm',38,54),move('lm',56,25),move('lb',33,12)], passes:[pass('lc','dm'),pass('dm','lm'),pass('lm','lw')], zone:zone(31,19,27,43,'Support triangle')},
    {title:'Wide attack', cue:'Keep the winger wide until the pass is on. Release them down the flank, then cut back behind the defensive line to the arriving interior instead of forcing a cross.', moves:[move('lw',92,15),move('lm',83,38),move('lb',44,14),move('st',90,56)], passes:[pass('dm','lw'),pass('lw','lm')], zone:zone(75,23,21,25,'Cutback zone')},
    {title:'Counter-press', cue:'After losing the ball, the closest attacker closes the carrier and the pivot protects the pass inside. If the first pressure is broken, drop into the block rather than chasing.', moves:[move('lw',66,24),move('lm',61,37),move('st',72,43),move('rw',66,73),move('rm',55,63),move('dm',46,46),move('lb',32,24),move('rb',31,76)], passes:[], zone:zone(60,21,17,27,'Pressure zone')},
    {title:'Defensive reset', cue:'If the opponent moves past your first pressure, recover with a midfielder and screen the central lane. Keep the back four connected and make the opponent go around you.', moves:[move('lb',23,23),move('lc',22,41),move('rc',22,59),move('rb',23,77),move('dm',33,50),move('lm',43,34),move('rm',43,66),move('lw',54,25),move('st',60,50),move('rw',54,75)], passes:[], zone:zone(26,32,22,36,'Central screen')},
  ],
};

export const analysis = {
  difficulty:'Intermediate', versionNote:'FC 25 · Classic controller preset. Role and menu names may differ in other editions or modes. This lesson is not a current FC Barcelona tactical report.',
  overview:'A Barcelona-inspired 4-3-3 uses width to stretch opponents and staggered midfield support to create short, diagonal options. The holding midfielder gives the team a way out under pressure and protects the middle when the ball is lost.',
  explanation:'On a real pitch, positional play depends on coordinated spacing, body orientation and timing. In FC 25, FC IQ Roles and Focuses influence movement off the ball; they do not guarantee any illustrated run. The chosen formation sets the out-of-possession shape, and roles change how players occupy space in possession.',
  strategy:'In Team Management choose a 4-3-3 variant with a CDM, start with Short Passing and a Balanced defensive approach. Try Holding – Defend at CDM, Winger – Balanced on one side, and Fullback – Defend on the opposite side. Inspect With Ball and Without Ball views with the right stick before playing.',
  pros:['Multiple outlets against a single presser.','A wide outlet can isolate a full-back.','Keeping the pivot and far-side full-back back reduces exposure on loss.'],
  cons:['A marked pivot can turn a central pass into a dangerous turnover.','Both full-backs pushing up can leave wide channels exposed.','Aggressive pressing costs stamina and can be bypassed by a direct pass.'],
  steps:[
    {title:'Set the base shape',detail:'Start in Kick-Off with the roles above. Pause and compare your with-ball and without-ball positions. Keep the opposite full-back conservative.'},
    {title:'Build through a triangle',detail:'Play centre-back → pivot → interior if the lanes are open. If the pivot is shadowed, reset through the keeper or play outside. Aim the left stick before tapping ground pass.',inputs:{pad:['south']}},
    {title:'Stretch and accelerate',detail:'Hold the winger wide, then progress when the defender steps inside. Try a pass-and-go or a through pass only when there is grass behind the line. Look for the late runner on the cutback.',inputs:{pad:['l1+south','north']}},
    {title:'React to the turnover',detail:'If you have nearby cover, close with the nearest player while the pivot screens the middle. If the opponent can face forward, recover with a midfielder and jockey instead of pulling a centre-back out.',inputs:{pad:['l2+ls']}},
  ],
  mistakes:[{mistake:'Forcing the first pass into midfield.',fix:'Use the outside outlet or reset until the pivot can receive facing forward.'},{mistake:'Holding sprint through the whole attack.',fix:'Release sprint before receiving so you can turn or play the next pass quickly.'},{mistake:'Pressing with both centre-backs.',fix:'Switch to a midfielder first; keep a defender covering the run in behind.'}],
  tips:['Use the third player: pass into a marked forward only if they have an immediate layoff to a free runner.','Try Inside Forward – Balanced on the far side if you want a diagonal threat; check who now supplies width.','Try five possessions in Kick-Off. Count how many reach the final third without a turnover through the centre. Repeat after adjusting one role, not the whole setup.'],
  evidence:[{claim:'FC IQ Roles and Focuses influence off-ball positioning; Short Passing brings support closer to the ball.',basis:'Game mechanic'},{claim:'Keeping the far-side full-back deeper is the coach’s suggested starting point, not an official Barça setting.',basis:'Coach opinion'}],
  provenance:'EA FC IQ Pitch Notes plus original studio coaching examples. No match tracking or gameplay telemetry used.',
};

export const controls = {
  primary:'pad', platforms:['ps','xbox'], note:'EA Sports FC 25 · Classic preset. In-game remapping, context and defending settings can change what buttons do. This is a tap-to-learn diagram, not live gamepad input.',
  bindings:[{action:'Aim or move',pad:['ls']},{action:'Ground pass in possession',pad:['south']},{action:'Through ball in possession',pad:['north']},{action:'Cross in possession / slide tackle when defending',pad:['west']},{action:'Shoot in possession / stand tackle when defending',pad:['east']},{action:'Trigger a run in possession / switch player when defending',pad:['l1']},{action:'Controlled sprint in possession / teammate contain when defending',pad:['r1']},{action:'Shield in possession / jockey when defending',pad:['l2']},{action:'Sprint with direction',pad:['r2']},{action:'Skill direction in possession / manual switch when defending',pad:['rs']}],
  combos:[
    {name:'Passing',note:'Hold the shoulder button while pressing ground pass to trigger a pass-and-go. Check the return lane before asking for the ball again.',pad:['l1+south']},
    {name:'Shooting',note:'Hold the right bumper and press shoot for a finesse shot. Try it from an angle on the attacker’s stronger foot.',pad:['r1+east']},
    {name:'Defending',note:'Hold jockey and use the left stick to mirror the dribbler. Stay between the ball and goal; tackle when the ball is exposed.',pad:['l2+ls']},
    {name:'Skill moves',note:'Fake shot: press shoot, then immediately press ground pass while aiming the exit with the left stick. These are two inputs in sequence, not a simultaneous combo.',pad:['east','south+ls']},
  ],
  exercises:[{name:'Five clean exits',goal:'In Kick-Off, complete five centre-back → pivot → interior sequences without sprinting through the first touch.',pad:['south','south']},{name:'Protect the centre',goal:'On a turnover, switch to a midfielder and jockey to block a central pass without pulling a centre-back out.',pad:['l1','l2+ls']}],
};

export const sources = {status:'ok',items:[
  {title:'FC 25: FC IQ Deep Dive',source:'EA SPORTS · official',url:'https://www.ea.com/games/ea-sports-fc/fc-25/news/pitch-notes-fc-25-fc-iq-deep-dive'},
  {title:'FC 25 Classic controls',source:'FIFPlay · community reference',url:'https://www.fifplay.com/fc-25-controls/'},
]};
