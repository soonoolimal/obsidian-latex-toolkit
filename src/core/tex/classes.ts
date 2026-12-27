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

const LETTERS = `
	alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa varkappa lambda mu nu xi pi varpi
	rho varrho sigma varsigma tau upsilon phi varphi chi psi omega digamma
	Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega
	varGamma varDelta varTheta varLambda varXi varPi varSigma varUpsilon varPhi varPsi varOmega
	ell hbar hslash imath jmath wp Re Im aleph beth gimel daleth eth
`;

/** Taken from MathJax like the lists above, without letters, triangles and other shapes. */
const ORDINARY_SYMBOLS = `
	angle bot complement emptyset exists flat forall infty mho nabla natural neg nexists partial prime sharp
	surd top varnothing
`;

/** `\left` and the like are not here, because `takesBracket` tells. */
const OPENING_OR_LAYOUT = `
	langle lbrace lbrack lceil lfloor lgroup lmoustache lvert lVert llcorner ulcorner colon cdotp ldotp not limits
	nolimits displaystyle textstyle scriptstyle scriptscriptstyle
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

const LETTER_COMMANDS = new Set(commandsIn(LETTERS));
const SYMBOL_COMMANDS = new Set(commandsIn(LETTERS + ORDINARY_SYMBOLS));
const NOT_SCRIPTED = new Set(commandsIn(OPENING_OR_LAYOUT));

/** `x`, `\alpha` or `\ell`. */
export function isLetter(token: string): boolean {
	return /^[A-Za-z]$/.test(token) || LETTER_COMMANDS.has(token);
}

/** A letter, or a command that stands in its place, such as `\nabla`. Not a function or an operator. */
export function isOrdinary(token: string): boolean {
	return /^[A-Za-z0-9]$/.test(token) || SYMBOL_COMMANDS.has(token);
}

/** Whether a command can have a subscript. Unknown commands can. */
export function takesScripts(command: string): boolean {
	return /^\\[A-Za-z]/.test(command) && operatorClass(command) === null && !NOT_SCRIPTED.has(command);
}

function commandsIn(list: string): string[] {
	return list
		.trim()
		.split(/\s+/)
		.map((name) => `\\${name}`);
}
