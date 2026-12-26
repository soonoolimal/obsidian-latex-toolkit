export default withDisableBackspacing([
    /* SPACING */
    {
        trigger: /(${GREEK}|${ORD}|${FUNC}|${ACC}|${OPR}|${BIN}|${REL}|${CUS}|${TAIL})([A-Za-z])/,
        replacement: "[[0]] [[1]]",
        options: "rmA",
        description: "Keep backslash (FONT follows custom rules)"
    },
    {trigger: /(\\)([^\\\s])/, replacement: "[[0]] [[1]]", options: "rmA", description: "Keep inline spacing"},
    {
        trigger: /(\\)"/,
        replacement: "[[0]] \\text{$0}",
        options: "rmA",
        priority: 1,
        description: "Exceptional prioritized handling for double quotes"
    },
    {
        trigger: /(?<=(?<!\\)(?:\\\\)*&)(\S)/u,
        replacement: (match) => {
            const replacements = {
                '"': "\\text{$0}",
                "(": "($0)",
                "{": "{$0}",
                "[": "[$0]",
                // "_": "_{$0}",
                // "^": "^{$0}",
                // "|": "\\mid",
            };

            return " " + (replacements[match[1]] ?? match[1]);
        },
        options: "rmA",
        priority: 1,
        context: inMatrixLikeEnvironment,
        description: "Exceptional prioritized handling for & in matrix-like environments"
    },

    // Disable Backspacing (Space Preservation)
    {
        trigger: /(?<=${DISABLEBACKSPACING})([^\\\s])/,
        replacement: " [[0]]",
        options: "rmA",
        description: "For aesthetic environment alignment (covering automatic TeX spacing symbols) and inline spacing"
    },
    {
        trigger: /(?<=${DISABLEBACKSPACING})"/,
        replacement: " \\text{$0}",
        options: "rmA",
        priority: 1,
        description: "Exceptional prioritized handling for double quotes"
    },
    {
        trigger: /(?<=(?:${DISABLEBACKSPACING}|\\))(\(|\{|\[)/,
        replacement: (match) => ({
            "(": " ($0)",
            "{": " {$0}",
            "[": " [$0]",
        })[match[1]],
        options: "rmA",
        priority: 1,
        description: "Exceptional prioritized handling for brackets"
    },

    /* BACKSLASH */
    {
        trigger: /[ ]?(${GREEK}|${ORD}|${FUNC}|${ACC}|${OPR}|${BIN}|${REL})/,
        replacement: "\\[[0]]",
        options: "rmA",
        description: "CUS, FONT and TAIL have separate rules (TAIL is handled in Arrows and Brackets sections)"
    },
    {trigger: "e\\xi sts", replacement: "\\exists", options: "mA"},
    {trigger: "cdots", replacement: "cdots", options: "mA", priority: 1},
    {trigger: "\\,dots", replacement: "\\ddots", options: "mA", priority: 1},
    {trigger: "tanh", replacement: "tanh", options: "mA", priority: 1},
    {
        trigger: /[ ]?([df]?)int/,
        replacement: (match) => ({
            "": "\\int",
            "d": "\\int_{$0}^{$1}$2\\,d${3:x}",
            "f": "\\int_{-\\infty}^{\\infty}$0\\,d${1:x}",
        })[match[1]],
        options: "rmA",
        priority: 1
    },
    {trigger: /(approx|sim|subset|prec|succ) eq/, replacement: "[[0]]eq", options: "rmA"},

    // Alternatives
    {trigger: /[ ]?\.\.\./, replacement: "\\cdots", options: "rmA"},
    {trigger: "sbs", replacement: "\\subset", options: "mA"},
    {trigger: "|", replacement: "\\mid", options: "mA", description: "Use mid rather than bare |"},
    {trigger: /[ ]?(prop|maps)/, replacement: "\\[[0]]to", options: "rmA"},
    {trigger: /[ ]?de\\note/, replacement: "\\triangleq", options: "rmA", priority: 1},

    // CUS (Custom Symbols)
    {trigger: /[ ]?([eu])ps/, replacement: "\\[[0]]psilon", options: "rmA"},
    {trigger: /[ ]?veps/, replacement: "\\varepsilon", options: "rmA", priority: 1},
    {trigger: /[ ]?vphi/, replacement: "\\varphi", options: "rmA", priority: 1},
    {trigger: /[ ]?inf/, replacement: "\\infty", options: "rmA", priority: 1},
    {trigger: "_{i}nf", replacement: "\\inf", options: "mA"},
    {trigger: /[ ]?sms/, replacement: "\\setminus", options: "rmA"},
    {trigger: /[ ]?simm/, replacement: "\\sim", options: "rmA", priority: 1},
    {trigger: /[ ]?inn/, replacement: "\\in", options: "rmA", priority: 1},
    {trigger: /[ ]?ceq/, replacement: "\\coloneqq", options: "rmA"},
    {
        trigger: /[ ]?(colon|:)/,
        replacement: ":",
        options: "rmA",
        description: "Use : rather than colon since inline spacing is incompatible"
    },

    // FONT (Fonts)
    {trigger: /[ ]?(${FONT})([A-Za-z])/, replacement: "\\math[[0]]{[[1]]}", options: "rmA"},
    {trigger: /(${ACC}) (${FONT})/, replacement: "[[0]]{\\math[[1]]{$0}}$1", options: "rmA"},

    // Beyond Variables
    {trigger: /[ ]?([CNQRZ])\1/, replacement: "\\mathbb{[[0]]}", options: "rmA"},
    {trigger: /[ ]?in dic/, replacement: "\\boldsymbol{1}[$0]", options: "rmA", priority: 1},
    {trigger: /[ ]?grad/, replacement: "\\nabla_{$1}$0($1)$2", options: "rmA"},
    {trigger: /[ ]?(sqrt|root)/, replacement: "\\sqrt{$0}", options: "rmA"},
    {trigger: /[ ]?(d?)(frac|div)/, replacement: "\\[[0]]frac{$0}{$1}", options: "rmA"},
    {trigger: "\\,div", replacement: "\\dfrac{$0}{$1}", options: "mA", priority: 1},
    {trigger: /[ ]?(d?)(prac|par)/, replacement: "\\[[0]]frac{\\partial$0}{\\partial$1}", options: "rmA"},
    {trigger: /[ ]?dd([A-Za-z])/, replacement: "\\,d[[0]]", options: "rmA"},
    {
        trigger: /[ ]?(PP|EE|var|cov|trace)/,
        replacement: (match) => ({
            PP: "\\mathrm{P}[$0]",
            EE: "\\mathbb{E}[$0]",
            var: "\\mathrm{Var}[$0]",
            cov: "\\mathrm{Cov}[$0]",
            trace: "\\mathrm{tr}($0)",
        })[match[1]],
        options: "rmA"
    },
    {trigger: /[ ]?kld/, replacement: "D_{\\mathrm{KL}}\\left[$0\\middle\\|$1\\right]", options: "rmA"},
    {trigger: /[ ]?(max|min)/, replacement: "\\[[0]]_{$0}", options: "rmA"},
    {trigger: /[ ]?a(?:rg)?(max|min)/, replacement: "\\operatorname*{arg[[0]]}_{$0}", options: "rMA", priority: 1},
    {trigger: /[ ]?not/, replacement: "\\not", options: "rmA"},
    {trigger: /\\mid(\|| dle)/, replacement: "\\middle|", options: "rmA", priority: 1, description: "Use middle| rather than bare ||"},
    {trigger: "in dep", replacement: "\\perp\\!\\!\\!\\perp", options: "mA"},
    {trigger: /[ ]?over/, replacement: "\\overset{$1}{$0}$2", options: "rmA"},
    {trigger: /[ ]?stack/, replacement: "\\substack{$0\\\\$1}", options: "rmA"},
    {trigger: /[ ]?(text|")/, replacement: "\\text{$0}", options: "rmA"},

    // Arrows
    {trigger: "->", replacement: "\\rightarrow", options: "mA"},
    {trigger: "<-", replacement: "\\leftarrow", options: "mA"},
    {trigger: "=>", replacement: "\\Rightarrow", options: "mA"},
    {trigger: "<=", replacement: "\\Leftarrow", options: "mA"},
    {trigger: "<>", replacement: "\\Leftrightarrow", options: "mA"},
    {trigger: /[ ]?X->/, replacement: "\\xrightarrow[\\large{$1}]{\\large{$0}}$2", options: "rmA"},
    {trigger: /[ ]?X<-/, replacement: "\\xleftarrow[\\large{$1}]{\\large{$0}}$2", options: "rmA"},

    // Brackets
    {trigger: "(", replacement: "($0)", options: "mA"},
    {trigger: "{", replacement: "{$0}", options: "mA"},
    {trigger: "[", replacement: "[$0]", options: "mA"},
    {trigger: /[ ]?set/, replacement: "\\{$0\\}", options: "rmA"},
    {trigger: /[ ]?pdot/, replacement: "\\langle$0\\rangle", options: "rmA"},
    {trigger: /[ ]?abs/, replacement: "\\lvert$0\\rvert", options: "rmA"},
    {trigger: /[ ]?norm/, replacement: "\\lVert$0\\rVert", options: "rmA", priority: 1},
    {trigger: /[ ]?plug/, replacement: "\\left.$0\\right|_{$1=$2}", options: "rmA"},
    {trigger: /[ ]?given/, replacement: "$2\\mid${0:dle|}$1", options: "rmA"},
    {trigger: /[ ]?lr/, replacement: "lr", options: "rmA"},
    {trigger: "lr(", replacement: "\\left($0\\right)", options: "mA"},
    {trigger: "lr{", replacement: "\\left\\{$0\\right\\}", options: "mA"},
    {trigger: "lr[", replacement: "\\left[$0\\right]", options: "mA"},
    {trigger: "lr<", replacement: "\\left\\langle$0\\right\\rangle", options: "mA"},
    {trigger: "lrabs", replacement: "\\left\\lvert$0\\right\\rvert", options: "mA", priority: 1},
    {trigger: "lrnorm", replacement: "\\left\\lVert$0\\right\\rVert", options: "mA", priority: 2},

    // Visual Operators
    {trigger: "L", replacement: (selection) => selection.replace(/\\(?:left|right|middle)/g, "\\Big"), options: "mv"},
    {trigger: "B", replacement: (selection) => selection.replace(/\\(?:left|right|middle)/g, "\\bigg"), options: "mv"},
    {trigger: "H", replacement: (selection) => selection.replace(/\\(?:left|right|middle)/g, "\\Bigg"), options: "mv"},
    {trigger: "U", replacement: "\\underbrace{${VISUAL}}_{\\large{$0}}$1", options: "mv"},
    {trigger: "O", replacement: "\\overbrace{${VISUAL}}^{\\large{$0}}$1", options: "mv"},
    {trigger: "C", replacement: "\\cancel{${VISUAL}}$0", options: "mv"},
    {trigger: "X", replacement: "\\xcancel{${VISUAL}}$0", options: "mv"},

    // Aesthetics
    {trigger: /[ ]?disp/, replacement: "\\displaystyle", options: "rmA"},
    {trigger: /[ ]?small/, replacement: "{\\small{$0}}$1", options: "rmA", priority: 1},
    {trigger: /[ ]?bold/, replacement: "\\boldsymbol{$0}", options: "rmA"},
    {
        trigger: /[ ]?color/,
        replacement: "{${2:\\ }{\\color{${0:gray}}$1}${3:\\ }}",
        options: "rmA",
        priority: 1
    },
    {trigger: "green", replacement: "limegreen", options: "mA", includedMacros: ["color"]},
    {trigger: "blue", replacement: "dodgerblue", options: "mA", includedMacros: ["color"]},
    {trigger: ",  ", replacement: ",\\", options: "mA"},

    /* SUBSCRIPTS AND SUPERSCRIPTS */
    {trigger: /(_|,,)/, replacement: "_{$0}", options: "rmA"},
    {trigger: /[ ]?([ijknt])\1/, replacement: "_{[[0]]}", options: "rmA", priority: -1},
    {trigger: /(?<![A-Za-ce-z\\])([A-Za-z])([0-9])/, replacement: "[[0]]_{[[1]]}", options: "rmA", priority: -1},
    {trigger: /\\(math(?:${FONT})|${ACC})\{([A-Za-z]+)\}([0-9])/, replacement: "\\[[0]]{[[1]]}_{[[2]]}", options: "rmA", priority: -1},
    {trigger: /((?:${GREEK})|ell)([0-9])/, replacement: "[[0]]_{[[1]]}", options: "rmA", priority: -1},
    {trigger: /(\^|--)/, replacement: "^{$0}", options: "rmA"},
    {trigger: /[ ]?(\*\*|star)/, replacement: "^{*}", options: "rmA"},
    {trigger: /[ ]?(\\top|trans)/, replacement: "^{\\top}", options: "rmA", priority: 1},
    {trigger: /[ ]?inv/, replacement: "^{-1}", options: "rmA", priority: 1},

    /* MULTI-SYMBOL EXCEPTIONS */
    {trigger: "\\s\\int heta", replacement: "\\sin\\theta", options: "mA", priority: 1},
    {trigger: "_{i}nt", replacement: "\\iint", options: "mA"},
    {trigger: "_{i}int", replacement: "\\iiint", options: "mA", priority: 2},
    {trigger: "\\cdots um", replacement: "\\cdot\\sum", options: "mA"},
    {trigger: "in eq", replacement: "i\\neq", options: "mA"},
    {trigger: "\\int", replacement: "\\in t", options: "mA", priority: 2},
    {
        trigger: /(?<=(${ORD}|${FUNC}|${ACC}|${REL}|${TAIL})?)\\(P|X|p|s|x)i[ ]?nn/,
        replacement: (match) => `${match[1] ? " " : ""}${match[2]}\\in`,
        options: "rmA",
        priority: 1
    },
    {
        trigger: /(?<=(${ORD}|${FUNC}|${ACC}|${REL}|${TAIL})?)\\(P|X|p|x)ii/,
        replacement: (match) => `${match[1] ? " " : ""}${match[2]}_{i}`,
        options: "rmA",
        priority: 1
    },
    {trigger: /[ ]?(P|X|p|x)_{i}nn/, replacement: "\\[[0]]i\\in", options: "rmA"},

    /* MANUAL EXPANSION */
    {trigger: /(sum|prod)/, replacement: "[[0]]_{${0:i}=${1:1}}^{${2:N}}$3", options: "rm"},
    {trigger: "int", replacement: "int$0\\,d${1:x}", options: "m"},
    {trigger: "iint", replacement: "iint$0\\,d${1:x}\\,d${2:y}", options: "m"},
    {trigger: "iiint", replacement: "iiint$0\\,d${1:x}\\,d${2:y}\\,d${3:z}", options: "m"},
    {trigger: "lim", replacement: "lim_{${0:n}\\to${1:\\infty}}$2", options: "m"},
    {trigger: /(cap|cup)/, replacement: "big[[0]]_{${0:i}=${1:1}}^{${2:N}}$3", options: "rm"},

    // Beyond Variables
    {trigger: "exp", replacement: "mathbb{E}_{$0}[$1]", options: "m"},

    /* ENVIRONMENTS */
    {trigger: /[ ]?env/, replacement: "\\begin{$0}\n$1\n\\end{$0}", options: "rMA"},
    {trigger: /[ ]?ali/, replacement: "\\begin{align*}\n$0\n\\end{align*}", options: "rMA"},
    {trigger: /[ ]?dali/, replacement: "\\begin{align*}\n&$0 \\\\[0.5em]\n$1\\ &$2\n\\end{align*}", options: "rMA"},
    {
        trigger: /[ ]?tali/,
        replacement: "\\begin{align*}\n&$0, \\\\[0.5em]\n&\\qquad$1\n\\end{align*}",
        options: "rMA"
    },
    {trigger: /[ ]?gather/, replacement: "\\begin{gather*}\n$0\n\\end{gather*}", options: "rMA"},

    // Cases
    {trigger: /[ ]?case/, replacement: "\\begin{cases}\n$0\n\\end{cases}", options: "rMA"},

    // Matrices
    {trigger: /[ ]?pm at/, replacement: "begin{pmatrix}\n$0\n\\end{pmatrix}", options: "rMA", priority: 1},
    {trigger: /[ ]?([bBvV]mat)/, replacement: "\\begin{[[0]]rix}\n$0\n\\end{[[0]]rix}", options: "rMA"},
    {trigger: /[ ]?mat/, replacement: "\\begin{bmatrix}\n$0\n\\end{bmatrix}", options: "rMA"},
    {trigger: /[ ]?array/, replacement: "\\begin{array}{c$0}\n$1\n\\end{array}", options: "rMA"},

    // Alignment
    {trigger: /(?<=^|\n)(tab)|[ ]?tab/, replacement: (match) => match[1] ? "&" : " &", options: "rMA"},
    {trigger: /(?<=^|\n)(teq)|[ ]?teq/, replacement: (match) => match[1] ? "&=" : " &=", options: "rMA"},
    {
        trigger: /&(->|=>|<>)/,
        replacement: (match) => ({
            "->": "&\\rightarrow",
            "=>": "&\\Rightarrow",
            "<>": "&\\Leftrightarrow",
        })[match[1]],
        options: "rMA",
        priority: 1
    },
    {trigger: "dab", replacement: "$0\\ &$1", options: "MA"},
    {trigger: "phan", replacement: "&${0:\\qquad }\\phantom{$1}${2:\\}$3", options: "MA"},
    {trigger: /[ ]?\\\\/, replacement: " \\\\[0.5em]", options: "MA"},

    // Annotations and Tags
    {
        trigger: /(&\\qquad[ ])?(where|s\.t\.|if|i\.e\.,|cause|desc)/,
        replacement: (match) => {
            const prefix = match[1] ?? "&&";
            const keyword = match[2];

            if (keyword === "cause") {
                return `${prefix}\\because`;
            }

            if (keyword === "desc") {
                return `${prefix}($0)`;
            }

            return `${prefix}\\text{${keyword} }`;
        },
        options: "rMA"
    },
    {trigger: /(?<=^|\n)(tag)|[ ]?tag/, replacement: (match) => match[1] ? "\\tag{$0}" : " \\tag{$0}", options: "rMA"},
    {trigger: "notag", replacement: "notag", options: "MA", priority: 1},

    /* INLINE MATH */
    {trigger: /[ ]?a(?:rg)?(max|min)/, replacement: "\\arg\\[[0]]_{$0}", options: "rnA", priority: 1},
    {trigger: /[ ]?pm at/, replacement: "begin{pmatrix}$0\\end{pmatrix}", options: "rnA", priority: 1},
    {trigger: /[ ]?([bBvV]mat)/, replacement: "\\begin{[[0]]rix}$0\\end{[[0]]rix}", options: "rnA"},
    {trigger: /[ ]?mat/, replacement: "\\begin{bmatrix}$0\\end{bmatrix}", options: "rnA"},

    /* TEXT MODE */
    {trigger: "mk", replacement: "$$0$", options: "tA"},
    {trigger: "mmk", replacement: "$$$0$$", options: "tA"},
    {trigger: "dm", replacement: "$$\n$0\n$$", options: "tAw"},
    {trigger: /[Ee]q\. /, triggerAfter: /(\)?)/, replacement: "$\\ref{eq:$0}$[[0]]$1", options: "rtA"},

    // Unicode Arrows
    {trigger: "->", replacement: "→", options: "tA"},
    {trigger: "<-", replacement: "←", options: "tA"},
    {trigger: "=>", replacement: "⇒", options: "tA"},
    {trigger: "<>", replacement: "⇔", options: "tA"},

    // Heading
    {trigger: /(#### |h4)/, replacement: "<span class=\"h4\">$0</span>$1", options: "tA"},

    // Callout
    {trigger: "callout", replacement: "> [!callout] $0\n> \n> $1", options: "tA"},
    {trigger: "call-center", replacement: "> [!center] \n> $0", options: "tA"},
    {trigger: ">", replacement: (selection) => selection.replace(/^/gm, "> "), options: "tv"},

    // Footnote
    {trigger: "fnote", replacement: "[^$0]", options: "tA"},

    // Custom Classes
    {trigger: "css-caption", replacement: "<span class=\"caption\">$0\n</span>$1", options: "tA"},
    {trigger: "css-math-caption", replacement: "<span class=\"math-caption\">(${0:a}). $1.$2\n</span>$3", options: "tA"},
    {trigger: "cbr", replacement: "<br>", options: "tA", description: "For css-caption only"},

    // Dummy Line
    {trigger: "LINE", replacement: "$\\phantom{\\text{This is dummy line for line break.}}$\n$0", options: "tA"},

    // Color Palette
    {
        trigger: /color-(red|orange|green|blue|gray)/,
        replacement: (match) => {
            const colors = {
                red: "crimson",
                orange: "orange",
                green: "limegreen",
                blue: "dodgerblue",
                purple: "mediumorchid",
                gray: "gray"
            };
            return `<span style="color: ${colors[match[1]]};">$0</span>$1`;
        },
        options: "rtA"
    },
    {trigger: "C", replacement: "~={${0:orange}}${VISUAL}=~$1", options: "tv"},

    /* TEMPORARY */
    {trigger: /[ ]?([g])\1/, replacement: "_{[[0]]}", options: "rmA", priority: 1},
    {trigger: /[ ]?da_{g}er/, replacement: "\\dagger", options: "rmA"},
]);

// Generate space-preserving variants of snippets for protected contexts.
function withDisableBackspacing(snippets) {
    const variables = require("latex-suite").snippetVariables;
    const auxiliary = variables["${AUXDISABLEBACKSPACING}"];
    const relations = variables["${REL}"];
    const optionalSpace = "[ ]?";

    if (typeof auxiliary !== "string") {
        throw new Error("Define ${AUXDISABLEBACKSPACING} in your snippet variables first.");
    }
    if (typeof relations !== "string") {
        throw new Error("Define ${REL} in your snippet variables first.");
    }

    const spacingTarget = `(?:\\\\)?(?:${auxiliary}|${relations})`;
    const direct = `&${spacingTarget}`;
    const overset = `&\\\\overset\\{\\([a-z]\\)\\}\\{${spacingTarget}\\}`;
    const disableBackspacing = `(?:${direct}|${overset})`;

    variables["${DISABLEBACKSPACING}"] = disableBackspacing;

    // Keep unrelated contexts separate (regex length breaks priority ties).
    const protectedContexts = [
        `(?:${disableBackspacing})`,
        `\\\\`,
        // Preserve existing spaces after leading blockquote markers.
        `(?:^|\\n)[ \\t]*(?:>[ \\t]*)+`,
    ];

    return snippets.flatMap((snippet) => {
        if (
            !(snippet.trigger instanceof RegExp) ||
            !snippet.trigger.source.startsWith(optionalSpace)
        ) {
            return [snippet];
        }

        const original = snippet.replacement;
        const replacement = typeof original === "string"
            ? " " + original
            : function (...args) {
                const result = original.apply(this, args);

                if (result === false) return false;
                if (typeof result !== "string") {
                    throw new TypeError("The replacement function must return a string or false.");
                }

                return " " + result;
            };

        const body = snippet.trigger.source.slice(optionalSpace.length);
        const originalContexts = snippet.context == null
            ? []
            : Array.isArray(snippet.context) ? snippet.context : [snippet.context];

        const preserveSpace = (lookbehind) => ({
            ...snippet,
            trigger: new RegExp(
                `(?<=${lookbehind})[ ](?:${body})`,
                snippet.trigger.flags
            ),
            replacement,
            priority: (snippet.priority ?? 0) + 1,
        });

        return [
            snippet,
            ...protectedContexts.map(preserveSpace),
            {
                ...preserveSpace("&[ ]*"),
                context: originalContexts.length === 0
                    ? inMatrixLikeEnvironment
                    : (args) => inMatrixLikeEnvironment(args) && originalContexts.some(
                        (condition) => condition(args)
                    ),
            },
        ];
    });
}

// Detect matrix-like environments using the innermost scope.
function inMatrixLikeEnvironment({ ctx }) {
    if (ctx.mode.snippetlessEnv) return false;

    for (const scope of ctx.getEnvNames()) {
        if (scope.kind === "math") return false;
        if (scope.kind === "environment") {
            return scope.name === "array" || /^[pbBvV]?matrix\*?$/.test(scope.name);
        }
    }

    return false;
}
