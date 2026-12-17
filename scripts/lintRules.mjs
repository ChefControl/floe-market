// Oxlint rules of our own, for what its built-in ones can't see. They work on syntax alone, without types.

/** Functions the game runs on every frame, by this project's names for them: updPlayer, update, tick, frame. */
const PER_FRAME = /^(upd|update|tick|animate|frame)([A-Z]|$)/;
/** Callbacks of these run at once, so they're still inside the frame. Any other callback (a click, a timer) isn't. */
const RUNS_NOW = /^(forEach|map|flatMap|some|every|filter|find|findIndex|reduce|sort)$/;
/** Three.js classes that cost something to make, over and over: maths objects, and what's uploaded to the GPU. */
const COSTLY = /^(Vector[234]|Quaternion|Matrix[34]|Color|Euler|Box[23]|Sphere|Ray|Raycaster|Plane|Object3D|Mesh|Group)$|(Geometry|Material|Texture|RenderTarget)$/;

const isFunction = node => /Function/.test(node.type);

function nameOf(fn)
{
    if (fn.id)
    {
        return fn.id.name;
    }

    const { parent } = fn;

    if (parent?.type === 'VariableDeclarator')
    {
        return parent.id.name;
    }

    if (parent?.type === 'Property' || parent?.type === 'MethodDefinition' || parent?.type === 'PropertyDefinition')
    {
        return parent.key.name;
    }
}

/** The per-frame function a node runs in, if it runs in one. */
function frameOf(node)
{
    for (let at = node.parent; at; at = at.parent)
    {
        if (!isFunction(at))
        {
            continue;
        }

        const name = nameOf(at);

        if (name && PER_FRAME.test(name))
        {
            return name;
        }

        if (at.parent?.type !== 'CallExpression' || !RUNS_NOW.test(at.parent.callee.property?.name))
        {
            return;
        }
    }
}

const noFrameAllocation = {
    create(context)
    {
        function report(node, what)
        {
            const frame = frameOf(node);

            if (frame)
            {
                context.report({ node, message: `${what} makes a new object inside ${frame}(), which runs every frame. Make it once outside and reuse it.` });
            }
        }

        return {
            NewExpression(node)
            {
                const name = node.callee.name ?? node.callee.property?.name;

                if (COSTLY.test(name))
                {
                    report(node, `new ${name}()`);
                }
            },
            CallExpression(node)
            {
                if (node.callee.name === 'V')
                {
                    report(node, 'V()');
                } // util.ts's short form of new Vector3()
                else if (node.callee.property?.name === 'clone' && !node.arguments.length)
                {
                    report(node, '.clone()');
                }
            },
        };
    },
};

const shaderCacheKey = {
    create: context => ({
        AssignmentExpression(node)
        {
            if (node.left.property?.name !== 'onBeforeCompile')
            {
                return;
            }

            let scope = node.parent;

            while (scope.parent && !isFunction(scope))
            {
                scope = scope.parent;
            }

            const material = context.sourceCode.getText(node.left.object);

            if (!context.sourceCode.getText(scope).includes(material + '.customProgramCacheKey'))
            {
                context.report({ node, message: `Set ${material}.customProgramCacheKey too, or three.js may reuse another material's shader for this one.` });
            }
        },
    }),
};

export default { meta: { name: 'floe' }, rules: { 'no-frame-allocation': noFrameAllocation, 'shader-cache-key': shaderCacheKey } };
