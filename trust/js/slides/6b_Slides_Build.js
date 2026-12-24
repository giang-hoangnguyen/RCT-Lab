// "Tự lập chiến lược": the player sets four rules, then sends the red hats
// into two neighbourhoods where the best rules are different. (RCT Lab)

var BUILD_ROUNDS = 12; // tournaments per try
var BUILD_WORLDS = {
	1: {
		noise: 0.05,
		agents: [
			{strategy:"mine", count:4},
			{strategy:"all_d", count:6},
			{strategy:"all_c", count:4},
			{strategy:"grudge", count:3},
			{strategy:"prober", count:3},
			{strategy:"tft", count:3},
			{strategy:"pavlov", count:2}
		]
	},
	2: {
		noise: 0,
		agents: [
			{strategy:"mine", count:4},
			{strategy:"prober", count:12},
			{strategy:"all_c", count:3},
			{strategy:"grudge", count:3},
			{strategy:"all_d", count:3}
		]
	}
};

// Which sentence explains this result?
var _buildReason = function(world, won){
	var r = PD.MINE;
	var good = (r.first==PD.COOPERATE && !r.poke);
	if(won){
		if(good && world==1 && r.after==2) return "build_win_1";
		if(good && world==2 && r.after==1 && r.forgive) return "build_win_2";
		return "build_win_luck";
	}
	if(r.first==PD.CHEAT) return "build_why_first";
	if(r.poke) return "build_why_poke";
	if(r.after==0) return "build_why_never";
	if(world==1 && r.after==1) return r.forgive ? "build_why_fast" : "build_why_grudge";
	if(world==2 && r.after==2) return "build_why_slow";
	if(world==2 && !r.forgive) return "build_why_grudge";
	return "build_why_luck";
};

var _buildSlide = function(world){

	return {
		id: (world==1) ? "build" : undefined,
		onstart: function(self){

			var o = self.objects;
			_.misc = {};

			// THIS WORLD
			Tournament.resetGlobalVariables();
			Tournament.INITIAL_AGENTS = JSON.parse(JSON.stringify(BUILD_WORLDS[world].agents));
			PD.NOISE = BUILD_WORLDS[world].noise;
			if(world==1) PD.MINE = {first:PD.COOPERATE, after:0, forgive:true, poke:false};
			self.add({id:"tournament", type:"Tournament", x:-20, y:-20});

			// PLAY, STEP, RESET
			self.add({
				id:"playButton", type:"Button", size:"medium",
				x:136, y:175, text_id:"label_start",
				onclick: function(){
					if(o.tournament.isAutoPlaying){
						publish("tournament/autoplay/stop");
					}else{
						if(finished) publish("tournament/reset");
						publish("tournament/autoplay/start");
					}
				}
			});
			self.add({
				id:"stepButton", type:"Button", size:"medium",
				x:136, y:245, text_id:"label_step",
				onclick: function(){
					if(finished) publish("tournament/reset");
					publish("tournament/step");
				}
			});
			self.add({
				id:"resetButton", type:"Button", size:"medium",
				x:136, y:315, text_id:"label_reset", message:"tournament/reset"
			});
			listen(_.misc, "tournament/autoplay/stop", function(){ o.playButton.setText("label_start"); });
			listen(_.misc, "tournament/autoplay/start", function(){ o.playButton.setText("label_stop"); });

			// WORDS
			self.add({
				id:"text", type:"TextBox",
				x:510, y:5, width:450, text_id:"build_"+world
			});

			// FOUR RULES: click a button to change it, and the tournament starts over
			var RULES = [
				{key:"first", options:[[PD.COOPERATE,"c"],[PD.CHEAT,"d"]]},
				{key:"after", options:[[0,"0"],[1,"1"],[2,"2"]]},
				{key:"forgive", options:[[true,"y"],[false,"n"]]},
				{key:"poke", options:[[false,"n"],[true,"y"]]}
			];
			var _showRules = function(){
				RULES.forEach(function(rule){
					var option = rule.options.find(function(x){ return x[0]===PD.MINE[rule.key]; });
					o["rule_"+rule.key].setText("build_"+rule.key+"_"+option[1]);
				});
				// Never strikes back? Then there's nothing to forgive.
				if(PD.MINE.after==0) o.rule_forgive.deactivate();
				else o.rule_forgive.activate();
			};
			RULES.forEach(function(rule, i){
				var y = 142 + i*56;
				self.add({
					id:"label_"+rule.key, type:"TextBox",
					x:510, y:y+15, width:250, noSelect:true, text_id:"build_"+rule.key
				});
				self.add({
					id:"rule_"+rule.key, type:"Button", size:"medium",
					x:765, y:y, text_id:"build_"+rule.key+"_"+rule.options[0][1],
					onclick: function(){
						var now = rule.options.findIndex(function(x){ return x[0]===PD.MINE[rule.key]; });
						PD.MINE[rule.key] = rule.options[(now+1)%rule.options.length][0];
						_showRules();
						publish("tournament/reset");
					}
				});
			});
			_showRules();

			// RESULT
			var rounds = 0;
			var tries = 0;
			var finished = false;
			self.add({id:"result", type:"TextBox", x:510, y:372, width:450, text:""});
			listen(_.misc, "tournament/reset", function(){
				rounds = 0;
				finished = false;
				o.result.setText("");
			});
			listen(_.misc, "tournament/step/completed", function(step){

				if(step!="reproduce" || finished) return;
				rounds++;

				// Head count
				var count = {};
				o.tournament.agents.forEach(function(a){
					count[a.strategyName] = (count[a.strategyName]||0) + 1;
				});
				var mine = count.mine || 0;
				var top = Object.keys(count).sort(function(a,b){ return count[b]-count[a]; })[0];
				var _fill = function(id){
					return Words.get(id).replace(/\[N\]/g, mine).replace(/\[T\]/g, rounds)
						.replace(/\[K\]/g, top).replace(/\[C\]/g, top=="mine" ? "" : Words.get("label_"+top).trim());
				};

				// Not yet...
				if(mine>0 && mine<25 && rounds<BUILD_ROUNDS){
					o.result.setText(_fill("build_wait"));
					return;
				}

				// That's it!
				finished = true;
				tries++;
				publish("tournament/autoplay/stop");
				var won = (mine>=13);
				var words = (mine==0) ? "build_out" : (won ? "build_win" : "build_lose");
				o.result.setText(_fill(words)+" "+Words.get(_buildReason(world, won)));
				_hide(o.result); _fadeIn(o.result, 100);

				// Won, or tried three times: you may go on
				if(won || tries>=3){
					var next = won ? (world==1 ? "build_next" : "build_next_2") : "build_skip";
					if(o.button){
						if(won) o.button.setText(next);
					}else{
						self.add({
							id:"button", type:"Button", x:510, y:466,
							text_id:next, size:"long", message:"slideshow/scratch"
						});
						_hide(o.button); _fadeIn(o.button, 300);
					}
				}

			});

		},
		onend: function(self){
			publish("tournament/autoplay/stop");
			unlisten(_.misc);
			self.clear();
		}
	};

};

SLIDES.push(_buildSlide(1));
SLIDES.push(_buildSlide(2));

SLIDES.push({
	onstart: function(self){

		var o = self.objects;

		// Everybody who made it, standing in a ring
		Tournament.resetGlobalVariables();
		Tournament.INITIAL_AGENTS = [{strategy:"mine", count:25}];
		self.add({id:"tournament", type:"Tournament", x:-20, y:-20});

		self.add({
			id:"text", type:"TextBox",
			x:510, y:10, width:450, height:500, text_id:"build_3"
		});
		_hide(o.text); _fadeIn(o.text, 100);

		self.add({
			id:"button", type:"Button", x:510, y:466,
			text_id:"build_3_btn", size:"long", message:"slideshow/scratch"
		});
		_hide(o.button); _fadeIn(o.button, 500);

	},
	onend: function(self){
		self.clear();
	}
});
