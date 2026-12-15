// The owner's code taste as lint rules. TASTE.md shows what each one wants.

const MAX_PARAMETERS   = 3;
const PER_FRAME        = /^(upd|update|tick|animate|frame)([A-Z]|$)/;
const QUESTION         = /^(get(?!Out|In|Up|Rid)|is|has|can|should|find|count|calc|compute)([A-Z]|$)/;
const TWO_JOBS         = /[a-z0-9]And[A-Z]/;
const LIST_STEPS       = new Set(['filter', 'map', 'flatMap', 'forEach', 'reduce']);
const LIBRARY_CALLS    = new Set(['toggle', 'addEventListener', 'removeEventListener', 'updateWorldMatrix', 'setAttribute']);
const EVERYDAY_NUMBERS = new Set([0, 1, 2]);
const COMPARISONS      = new Set(['<', '<=', '>', '>=', '===', '!==']);
const OLD_CODE         = /^\s*((const|let|return|import|export|if|for|while|function)\b.*[;{(]|[\w.]+\(.*\);|[\w.]+ [+-]?= .*;|\}( else.*)?)\s*$/;
const TOOL_INSTRUCTION = /^\s*(@vitest|@ts-|oxlint-|eslint-|\/ <reference)|@__PURE__|@vite-ignore/;

function isFunction(node)
{
    return /Function/.test(node.type);
}

function nameOf(fn)
{
    const { parent } = fn;
    const holder     = fn.id ?? (parent?.type === 'VariableDeclarator' ? parent.id : parent?.key);

    return holder?.name ?? '';
}

function functionAround(node)
{
    let place = node.parent;

    while (place && !isFunction(place))
    {
        place = place.parent;
    }

    return place;
}

function onEveryFunction(check)
{
    return { FunctionDeclaration: check, FunctionExpression: check, ArrowFunctionExpression: check };
}

function plainParameter(parameter)
{
    return parameter.type === 'AssignmentPattern' ? parameter.left : parameter;
}

function isSwitch(parameter)
{
    const type = plainParameter(parameter).typeAnnotation?.typeAnnotation.type;

    return type === 'TSBooleanKeyword' || typeof parameter.right?.value === 'boolean';
}

function choosesBy(test, name)
{
    if (test.type === 'UnaryExpression')
    {
        return choosesBy(test.argument, name);
    }

    if (test.type === 'LogicalExpression')
    {
        return choosesBy(test.left, name) || choosesBy(test.right, name);
    }

    return test.type === 'Identifier' && test.name === name;
}

const noFlagSwitch =
    {
        create(context)
        {
            const reported = new Set();

            function check(node)
            {
                for (const parameter of functionAround(node)?.params ?? [])
                {
                    const { name } = plainParameter(parameter);

                    if (isSwitch(parameter) && choosesBy(node.test, name) && !reported.has(parameter))
                    {
                        reported.add(parameter);
                        context.report({ node: parameter, message: `"${name}" switches between two jobs. Write two functions.` });
                    }
                }
            }

            return { IfStatement: check };
        },
    };

const noMysteryBoolean =
    {
        create(context)
        {
            return {
                CallExpression(node)
                {
                    const called = node.callee.name ?? node.callee.property?.name;

                    if (node.arguments.length < 2 || LIBRARY_CALLS.has(called))
                    {
                        return;
                    }

                    for (const argument of node.arguments)
                    {
                        if (typeof argument.value === 'boolean')
                        {
                            context.report({ node: argument, message: `Nobody can tell what this ${argument.value} means. Give it a label: { open: ${argument.value} }.` });
                        }
                    }
                },
            };
        },
    };

function ownerOf(target)
{
    let owner = target;

    while (owner.type === 'MemberExpression' || owner.type === 'TSNonNullExpression')
    {
        owner = owner.object ?? owner.expression;
    }

    return owner;
}

function isMadeInside(context, name, fn)
{
    let scope = context.sourceCode.getScope(fn.body.body?.[0] ?? fn.body);

    while (scope && !scope.set.has(name))
    {
        scope = scope.upper;
    }

    const made = scope?.set.get(name)?.defs[0];

    return made !== undefined && made.type !== 'Parameter' && made.node.range[0] >= fn.range[0] && made.node.range[1] <= fn.range[1];
}

const questionsOnlyAnswer =
    {
        create(context)
        {
            function check(node, target)
            {
                const fn = functionAround(node);

                if (!fn || !QUESTION.test(nameOf(fn)))
                {
                    return;
                }

                const owner = ownerOf(target);

                if (owner.type === 'ThisExpression' || (owner.type === 'Identifier' && !isMadeInside(context, owner.name, fn)))
                {
                    context.report({ node, message: `${nameOf(fn)}() sounds like a question, but it changes something. Split it or rename it.` });
                }
            }

            return {
                AssignmentExpression: node => check(node, node.left),
                UpdateExpression:     node => check(node, node.argument),
            };
        },
    };

const noAndInName =
    {
        create(context)
        {
            return onEveryFunction(node =>
            {
                if (TWO_JOBS.test(nameOf(node)))
                {
                    context.report({ node, message: `${nameOf(node)}() says it does two jobs. Write two functions.` });
                }
            });
        },
    };

const fewParameters =
    {
        create(context)
        {
            return onEveryFunction(node =>
            {
                if (node.params.length > MAX_PARAMETERS && !PER_FRAME.test(nameOf(node)))
                {
                    context.report({ node, message: `${node.params.length} unlabelled values. Above ${MAX_PARAMETERS}, take one object with a label for each.` });
                }
            });
        },
    };

function isListStep(node)
{
    return node?.type === 'CallExpression' && LIST_STEPS.has(node.callee.property?.name);
}

const plainLoops =
    {
        create(context)
        {
            return {
                CallExpression(node)
                {
                    if (isListStep(node) && isListStep(node.callee.object))
                    {
                        context.report({ node, message: 'Chained list steps. Write a plain loop.' });
                    }
                },
            };
        },
    };

const namedLimits =
    {
        create(context)
        {
            function check(node, side)
            {
                if (typeof side.value === 'number' && !EVERYDAY_NUMBERS.has(side.value))
                {
                    context.report({ node, message: `What is ${side.raw}? Name it at the top of the file.` });
                }
            }

            return {
                BinaryExpression(node)
                {
                    if (COMPARISONS.has(node.operator))
                    {
                        check(node, node.left);
                        check(node, node.right);
                    }
                },
            };
        },
    };

const shortComments =
    {
        create(context)
        {
            return {
                Program()
                {
                    let lineAbove = -1;

                    for (const comment of context.sourceCode.getAllComments())
                    {
                        const { start, end } = comment.loc;

                        if (TOOL_INSTRUCTION.test(comment.value))
                        {
                            continue;
                        }

                        if (OLD_CODE.test(comment.value))
                        {
                            context.report({ loc: comment.loc, message: 'Old code in a comment. Delete it: git remembers.' });
                        }
                        else if (comment.type === 'Block' || start.line === lineAbove + 1)
                        {
                            context.report({ loc: comment.loc, message: 'A comment is one short // line that says why. Let names say the rest.' });
                        }

                        lineAbove = end.line;
                    }
                },
            };
        },
    };

function singleValue(statement)
{
    const declaration = statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement;

    if (declaration?.type !== 'VariableDeclaration' || declaration.declarations.length > 1)
    {
        return null;
    }

    const [value] = declaration.declarations;
    const oneLine = value.id.loc.end.line === statement.loc.start.line;

    return value.init && oneLine ? value : null;
}

function neighbours(statements)
{
    const groups  = [];
    let lineAbove = -1;

    for (const statement of statements)
    {
        const value = singleValue(statement);

        if (!value)
        {
            lineAbove = -1;
            continue;
        }

        if (statement.loc.start.line !== lineAbove + 1)
        {
            groups.push([]);
        }

        groups.at(-1).push(value);
        lineAbove = statement.loc.start.line === statement.loc.end.line ? statement.loc.end.line : -1;
    }

    return groups;
}

const alignEquals =
    {
        meta: { fixable: 'whitespace' },
        create(context)
        {
            const { sourceCode } = context;

            function align(group)
            {
                const widths = [];

                for (const value of group)
                {
                    widths.push(value.id.loc.end.column);
                }

                const column = Math.max(...widths) + 1;

                for (const value of group)
                {
                    const equals = sourceCode.getTokenAfter(value.id);
                    const space  = ' '.repeat(column - value.id.loc.end.column);

                    if (equals.loc.start.column !== column)
                    {
                        context.report({ node: value, message: 'Line up the equals signs.', fix: fixer => fixer.replaceTextRange([value.id.range[1], equals.range[0]], space) });
                    }
                }
            }

            function check(node)
            {
                for (const group of neighbours(node.body))
                {
                    align(group);
                }
            }

            return { Program: check, BlockStatement: check };
        },
    };

export default {
    meta: { name: 'taste' },
    rules:
        {
            'align-equals':          alignEquals,
            'few-parameters':        fewParameters,
            'named-limits':          namedLimits,
            'no-and-in-name':        noAndInName,
            'no-flag-switch':        noFlagSwitch,
            'no-mystery-boolean':    noMysteryBoolean,
            'plain-loops':           plainLoops,
            'questions-only-answer': questionsOnlyAnswer,
            'short-comments':        shortComments,
        },
};
