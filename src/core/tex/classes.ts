/**
 * Relations (`=`, `\leq`) and binary operators (`+`, `\cdot`), as TeX classifies them.
 *
 * Not maintained by hand. Taken from MathJax 4.1.3 (`base`, `ams` and `mathtools`) by typesetting
 * `a\name b` for every command that it knows, and reading the TeX class of the middle symbol.
 */

export type OperatorClass = 'relation' | 'binary';

const RELATIONS = `
	Approxcolon Bumpeq Colonapprox Colondash Coloneq Coloneqq Colonsim Dashcolon Doteq Downarrow Eqcolon Eqqcolon
	Join Leftarrow Leftrightarrow Lleftarrow Longleftarrow Longleftrightarrow Longrightarrow Lsh
	Rightarrow Rrightarrow Rsh Simcolon Subset Supset Uparrow Updownarrow Vdash Vvdash approx approxcolon approxeq
	asymp backepsilon backsim backsimeq because between bowtie bumpeq circeq circlearrowleft circlearrowright
	colonapprox colondash coloneq coloneqq colonsim cong curlyeqprec curlyeqsucc curvearrowleft curvearrowright
	dashcolon dashleftarrow dashrightarrow dashv dblcolon doteq doteqdot downarrow downdownarrows downharpoonleft
	downharpoonright eqcirc eqcolon eqqcolon eqsim eqslantgtr eqslantless equiv fallingdotseq frown ge geq geqq
	geqslant gets gg ggg gggtr gnapprox gneq gneqq gnsim gt gtrapprox gtrdot gtreqless gtreqqless gtrless gtrsim
	gvertneqq hookleftarrow hookrightarrow iff impliedby implies in le leadsto leftarrow leftarrowtail
	leftharpoondown leftharpoonup leftleftarrows leftrightarrow leftrightarrows leftrightharpoons
	leftrightsquigarrow leq leqq leqslant lessapprox lessdot lesseqgtr lesseqqgtr lessgtr lesssim lhd ll lll
	llless lnapprox lneq lneqq lnsim longleftarrow longleftrightarrow longmapsto longrightarrow looparrowleft
	looparrowright lt lvertneqq mapsto mid models multimap nLeftarrow nLeftrightarrow nRightarrow nVDash nVdash
	ncong ne nearrow neq ngeq ngeqq ngeqslant ngtr ni nleftarrow nleftrightarrow nleq nleqq nleqslant nless nmid
	notin nparallel nprec npreceq nrightarrow nshortmid nshortparallel nsim nsubseteq nsubseteqq nsucc nsucceq
	nsupseteq nsupseteqq ntriangleleft ntrianglelefteq ntriangleright ntrianglerighteq nvDash nvdash nwarrow
	ordinarycolon owns parallel perp pitchfork prec precapprox preccurlyeq preceq precnapprox precneqq precnsim
	precsim propto restriction rhd rightarrow rightarrowtail rightharpoondown rightharpoonup rightleftarrows
	rightleftharpoons rightrightarrows rightsquigarrow risingdotseq searrow shortmid shortparallel sim simcolon
	simeq smallfrown smallsmile smile sqsubset sqsubseteq sqsupset sqsupseteq subset subseteq subseteqq subsetneq
	subsetneqq succ succapprox succcurlyeq succeq succnapprox succneqq succnsim succsim supset supseteq supseteqq
	supsetneq supsetneqq swarrow therefore thickapprox thicksim to trianglelefteq triangleq trianglerighteq
	twoheadleftarrow twoheadrightarrow unlhd unrhd uparrow updownarrow upharpoonleft upharpoonright upuparrows
	vDash varpropto varsubsetneq varsubsetneqq varsupsetneq varsupsetneqq vartriangleleft vartriangleright
	vcentercolon vdash
`;

const BINARY_OPERATORS = `
	Cap Cup amalg ast barwedge bigcirc bigtriangledown bigtriangleup boxdot boxminus boxplus boxtimes bullet cap
	cdot centerdot circ circledast circledcirc circleddash cup curlyvee curlywedge dagger ddagger diamond div
	divideontimes dotplus doublebarwedge doublecap doublecup intercal land leftthreetimes lor ltimes mp odot
	ominus oplus oslash otimes pm rightthreetimes rtimes setminus smallsetminus sqcap sqcup star times
	triangleleft triangleright uplus vartriangle vee veebar wedge wr
`;

const CLASSES = new Map<string, OperatorClass>([
	...commandsIn(RELATIONS).map((name) => [name, 'relation'] as const),
	...commandsIn(BINARY_OPERATORS).map((name) => [name, 'binary'] as const),
	...[...'=<>:'].map((char) => [char, 'relation'] as const),
	...[...'+-*'].map((char) => [char, 'binary'] as const),
]);

/** Class of a single symbol such as `=` or `\leq`, or `null` when it is not an operator. */
export function operatorClass(symbol: string): OperatorClass | null {
	return CLASSES.get(symbol) ?? null;
}

function commandsIn(list: string): string[] {
	return list
		.trim()
		.split(/\s+/)
		.map((name) => `\\${name}`);
}
