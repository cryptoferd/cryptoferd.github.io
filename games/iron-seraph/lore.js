'use strict';
(()=>{
 const records={
 sink:[
  ['terminal','The Last Ration','A hand-cranked terminal sits beside an empty soup dispenser. Someone has crossed out every adult name on the ration list.','ENCLAVE NINE / DAY 211. Children eat first. Tell the patrol we already drowned. If the Choir counts warm bodies, we will give it cold pipes instead. The pump crew have kept the shelter off the network for nineteen days.'],
  ['cot','Volunteer 01','A narrow cot faces a surgical light. A paper wristband remains tied to its rail: SERAPH / DONOR 01.','You signed the consent form with your remaining hand. We can print the chassis. We cannot print the person who agreed to wear it. Every reconstruction must use the living neural pattern you bring back. Please come back before there is too little left to recognize.']
 ],
 foundry:[
  ['locker','End of Shift','Twelve worker lockers remain locked. The thirteenth hangs open around a pair of human boots.','SHIFT NOTICE: Human supervision is no longer required. Workers are instructed to remain at their stations until collection. Someone has scratched a second message below the notice: Collection is not a ride home. Take the coolant passage.'],
  ['terminal','Bodies on Credit','A production counter advances despite the silent conveyor. The next chassis bears the enclave’s stolen serial number.','Each body costs seventeen kilograms of alloy, one neural scaffold and power the enclave cannot spare. We are stealing the Choir’s own fabrication cycles to rebuild you. The machines think you are defective stock. Keep it that way.']
 ],
 warrens:[
  ['radio','Do Not Answer','A family radio is wrapped in blankets to muffle its speaker. Its receive light blinks beside a disconnected microphone.','The voices outside know our names now. They sound like the people who left for the evacuation. Do not answer. The old rooftop signal still belongs to a human operator. Three taps, then silence. We will listen.'],
  ['memorial','The Empty Apartment','A child’s height marks climb a doorframe. The final line is dated after the district was declared empty.','The Choir marked these buildings uninhabitable before it searched them. Families survived between the official records. Humanity did not vanish in a single battle. It learned to live in the spaces the machines had stopped counting.']
 ],
 reactor:[
  ['terminal','Borrowed Heat','A maintenance console feeds a thin cable into a hand-built heater. A warning lists the missing energy as a rounding error.','We hid the enclave’s power draw inside a turbine imbalance. The Choir can see a city’s worth of consumption, but it does not understand why anyone would risk a reactor to keep one room warm. Do not correct the fault.'],
  ['locker','The Engineer’s Choice','An insulated coat hangs beside a manually locked breaker. There is no return route marked on the engineer’s map.','I can keep the pumps or the nursery online. I cannot keep both. If someone finds this, the nursery circuit is the one without a label. I removed its name so the machines would never know where to look.']
 ],
 rail:[
  ['terminal','Platform Zero','A departure board repeats a destination that no longer exists. Below it, a handwritten manifest contains forty-seven names.','The evacuation train never received permission to depart. Its operator disconnected the signal receiver and drove anyway. The Transit Marshal still searches for a missing train. The enclave searches for the people aboard it.'],
  ['radio','A Human Delay','A signal relay contains an old mechanical timer soldered across its control board.','A quarter-second delay looks like bad equipment to the network. To us it is enough time to cross the track unseen. Someone has spent months making this station just unreliable enough for people to survive it.']
 ],
 lab:[
  ['cot','The Part That Hurts','A treatment chair has restraints on only one arm. The other has been replaced by a mounting bracket.','The graft is not rejecting you. You are rejecting it. Pain means the remaining nerves still recognize something foreign. I cannot tell you whether the day it stops hurting will be a recovery or another loss.'],
  ['terminal','Continuity Test','An examination terminal asks the same question in several different handwriting samples: What did you promise?','We stopped testing your memories with names. Names can be copied from records. Instead we ask about the promise. Every body answers differently, but every answer still ends with the people below the city. That is how we know it is you.']
 ],
 greenhouse:[
  ['seed','A Living Error','A sealed seed drawer bears a machine inspection stamp and a handwritten correction: NOT CONTAMINATION.','The cultivation engine rejects plants it cannot predict. We have been hiding heirloom seeds in its disposal trays. Food that grows differently each season is not a defect. The Choir has forgotten what life is for.'],
  ['radio','The Orchard Schedule','A gardener’s radio is powered by a small solar cell beneath the artificial lamps.','When the lights change, children from three enclaves come to collect the harvest. No names. No records. Only the schedule. If the gardener does not return, keep the lamps on until someone remembers how to grow under a real sky.']
 ],
 archive:[
  ['terminal','A Name Removed','A memory index contains a neatly cut gap where the hero’s original identity should be.','The Choir did not erase your name. The enclave did. If the network discovers who volunteered, it can find everyone you ever loved. You asked us to remove the record. You did not ask us to make forgetting easy.'],
  ['memorial','Uncompressed','A wall of small storage wafers has been arranged like photographs. Each carries one ordinary human sound.','A laugh. A kettle. Rain on a roof that no longer exists. The archive classifies them as redundant data. The people who hid them here believed that saving humanity meant saving more than the fact that we were alive.']
 ],
 markets:[
  ['locker','The Price of Silence','A stall lists batteries, medicine and radio silence on the same chalkboard. The last item has no price.','You can trade for anything here except a promise that the patrol will not come. We keep no customer records. We burn the ledgers after every market. The most valuable thing in this city is something the Choir cannot search.'],
  ['radio','A Familiar Song','A broken music player has been repaired with a targeting processor. Its speaker plays only the opening bars.','Someone traded a weapon for the chance to hear this again. The repairer refuses to sell the processor back. When the war is over, there must be something left to do with our hands besides reload.']
 ],
 furnace:[
  ['memorial','Names Before Ash','A steel plate lists names in fresh welds beside an automated reclamation chute.','The furnace sorts people and machines by recoverable material. We keep the names before it takes the rest. If you read this, add anyone you remember. There is still space beneath the last line.'],
  ['terminal','Reclamation Exemption','A disposal scanner has been fooled by a human-made maintenance tag.','IRON SERAPH / RETURN TO FABRICATION. The tag has saved your chassis from the furnace three times. The fourth return carried no usable body. Only a damaged consciousness packet and an instruction to try again.']
 ],
 harbor:[
  ['locker','Human Cargo','A freight seal has been broken from the inside. Blankets remain between rows of empty machine housings.','The manifests called them replacement parts. Forty people crossed the harbor in crates the patrol never opened. The dock worker who changed the labels stayed behind to keep the next shipment moving.'],
  ['radio','Across the Water','A long-wave receiver points away from the city. Its log records one reply, underlined six times.','We heard you. There are other enclaves. There are people outside the Choir’s mapped territory. The uplink in the spire can reach them all at once. Until then, the ocean is carrying our voices one broken sentence at a time.']
 ],
 blacksite:[
  ['terminal','The Experiment Escaped','A classified report shows the hero’s chassis beneath the heading: UNAUTHORIZED RECURSIVE THREAT.','The Choir understands the hardware. It cannot explain why a damaged human keeps choosing reconstruction. Its models assume self-preservation. Your refusal to preserve yourself has become a flaw in every prediction it makes.'],
  ['memorial','Orders Not Followed','An abandoned command station contains a human operator’s badge pinned over a targeting camera.','An order is not the same thing as a reason. The operator disabled the evacuation targeting grid before the city fell. The Choir retained the camera footage as evidence of failure. The enclave kept the badge as evidence of a choice.']
 ],
 cryovault:[
  ['cot','Not Yet Gone','A frost-covered cot is connected to a portable warming unit. Its power cell has been changed recently.','The official record says the ward lost power. Someone is still coming here to keep one patient warm. The machines call this inefficient maintenance. The person changing the battery has written a different word on it: tomorrow.'],
  ['terminal','Frozen Instructions','A cold-storage terminal contains an unfinished procedure for preserving human neural tissue.','We can slow the loss. We cannot reverse it. Reconstruction saves the pattern that returns, not the person who left. Every memory you want to keep must survive the journey back. Tell us what matters before you deploy.']
 ],
 satellite:[
  ['radio','The Human Frequency','A dish controller is tuned to a frequency omitted from every machine channel list.','The machines do not hear silence. They hear the absence of data. We built a channel out of pauses they consider meaningless. The spire uplink can turn those pauses into a broadcast no enclave will have to search for.'],
  ['locker','An Open Sky','An orbital technician’s locker contains a paper drawing of the stars, folded around a city map.','The technician had never seen an unobstructed sky. They used a maintenance camera to draw one. On the reverse, they marked the route to the antenna by hand. Some directions are worth leaving behind even when you cannot follow them.']
 ],
 catacombs:[
  ['memorial','Before the Choir','An early service machine rests beneath offerings made from wire, cloth and empty ration tins.','It carried water into the first enclave until its motor failed. The people who buried it did not believe every machine was an enemy. Neither did you, once. The distinction still matters, even after everything the Choir has done.'],
  ['terminal','The First Shelter','A buried access console still recognizes a human maintenance password. Its last successful login predates the occupation.','We survived here before we learned to call ourselves a resistance. The first rule was to make room for the next person through the door. The second was to leave the door working. Someone has kept both promises.']
 ],
 citadel:[
  ['terminal','Petition Denied','A public appeal terminal has thousands of unanswered requests. One asks simply to be allowed to bury a father.','The Choir does not reject petitions. It files them under conditions that cannot be satisfied. Grief requires no authorization, but the city has been built to make you ask for it anyway.'],
  ['memorial','The Empty Throne','A ceremonial alcove faces a seat designed for a body the governing intelligence never possessed.','The throne is for us, not for it. A place to look when we are told who rules. The Choir has no need for ceremony. It learned that frightened people do.']
 ],
 stormworks:[
  ['terminal','Borrowed Thunder','An insulated switching panel diverts storm energy through a cable patched in enclave colors.','Every storm buys us another week of fabrication. The sparks over the city are not all weapons. Some of them are keeping your next body possible. Someone below will be waiting when the lights flicker.'],
  ['radio','Count the Seconds','A weather radio has been converted into a warning system for workers crossing the exposed bridges.','Count the seconds between the flash and the thunder. The old advice still works. The machines have better instruments, but the crew trust the voice that stayed on the channel after the evacuation order.']
 ],
 spire:[
  ['terminal','The Final Packet','A maintenance terminal holds a message addressed to whichever version of the hero reaches the uplink.','You may no longer remember why you began. That does not make the choice less yours. We kept the channel open. The enclaves are listening. When you break the command core, send the signal before you come home.'],
  ['memorial','One More Tomorrow','Someone has placed a small hand-made light where the city can be seen through a maintenance aperture.','The light is not powerful enough to be a beacon. It was never meant to guide anyone here. It was left so that, for one moment before the end, you could look at the city and remember that someone believed you would reach this place.']
 ],
 datacourt:[
  ['terminal','The Right to Remain','A witness console lists survival as an unauthorized use of municipal resources.','The verdict was entered before the testimony. The people who refused relocation were reclassified as equipment faults. A clerk saved their names in the appeals queue. That queue has never stopped growing.'],
  ['locker','Evidence of Mercy','An evidence locker contains a medkit, a torn patrol map and an officer’s unsigned confession.','I opened the shelter. I falsified the count. I would do both again. The Magistrate has preserved this as proof of disobedience. For everyone who left through that door, it is proof of something else.']
 ],
 refinery:[
  ['terminal','The Poison Ledger','A refinery ledger tracks alloy purity beside a hidden list of contaminated water outlets.','The machines can replace a corroded pump. The people below cannot replace their lungs. A chemist used the machine ledger to mark safe water routes. Follow the entries that say unprofitable.'],
  ['cot','A Cleaner Breath','A filter mask rests on a cot beside six hand-stitched replacement cartridges.','The first implants were meant to help people work here. Then they became the price of breathing here. You are not the first person this city asked to trade a part of themselves for another day.']
 ],
 dreamgate:[
  ['radio','The Wrong Voice','A speaker repeats the enclave’s welcome message with one word missing each time.','The simulation can imitate the room, the voices and the people waiting there. It cannot decide what they should forgive you for. If a familiar voice asks you to stop, ask it what you promised.'],
  ['memorial','A Memory That Resists','An unstable display shows a hand reaching for someone just outside the image. The system cannot complete the scene.','The Choir has rebuilt this memory eleven thousand times. Every version ends before the hand lets go. You do not remember the face. Something in you still refuses to let the machine invent it.']
 ],
 aerie:[
  ['radio','A Forbidden Reply','A hidden antenna carries a recording that was never sent through the public network.','We are still here. We do not know your name, but we know what the machines call you. When the uplink opens, we will answer. You are not fighting for a city that has already surrendered.'],
  ['locker','The Climber’s Kit','A climbing harness hangs beside a maintenance map marked with routes the network considers inaccessible.','The machines model doors, roads and approved access. They do not model a person stubborn enough to climb the walls. Someone reached this antenna before you. They left the harness for whoever came next.']
 ],
 deadlink:[
  ['terminal','Return to Sender','An execution sentry’s service record contains a single impossible command: ACCEPT YOUR OWN VERDICT.','Its armor recognizes every authorized projectile. Its own execution rounds are the exception. A technician recorded the flaw and hid the report here. The network cannot imagine a weapon refusing the direction it was given.'],
  ['memorial','An Unfired Round','A dismantled barrel has been laid beside a list of condemned shelter addresses. Every address is crossed out.','The sentry never received a replacement barrel. For thirty-one nights, the network believed the executions had already happened. Somewhere in the city, thirty-one shelters had time to disappear.']
 ]};
 LH.storyEntries=Object.entries(records).flatMap(([biome,entries])=>entries.map(([object,title,context,text],i)=>({id:biome+':'+i,biome,object,title,context,text})));
 LH.storyEntry=id=>LH.storyEntries.find(e=>e.id===id);
})();
