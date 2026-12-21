// Guard against browser page translation (Edge, Chrome).
//
// The translator replaces text nodes with its own <font> elements. React still
// holds the old nodes. When React later removes or inserts next to one of them,
// the browser throws "NotFoundError: Failed to execute 'removeChild' on 'Node'"
// and the page falls to its error boundary.
//
// This makes the two DOM calls tolerant: a node that the translator moved is
// handled where it now is, without an error. Known React limitation:
// https://github.com/facebook/react/issues/11538

type GuardedNode = typeof Node & { __translateGuard?: boolean }

export function installTranslateDomGuard(): void {
  if (typeof Node !== "function" || !Node.prototype) return
  const NodeCtor = Node as GuardedNode
  if (NodeCtor.__translateGuard) return
  NodeCtor.__translateGuard = true

  const originalRemoveChild = Node.prototype.removeChild
  const originalInsertBefore = Node.prototype.insertBefore

  Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child.parentNode === this) {
      return originalRemoveChild.call(this, child) as T
    }
    // The translator moved or detached the node. Remove it from where it is now.
    const actualParent = child.parentNode
    if (actualParent) {
      try {
        originalRemoveChild.call(actualParent, child)
      } catch {
        // Nothing to remove.
      }
    }
    return child
  }

  Node.prototype.insertBefore = function <T extends Node>(
    this: Node,
    newNode: T,
    referenceNode: Node | null,
  ): T {
    if (!referenceNode || referenceNode.parentNode === this) {
      return originalInsertBefore.call(this, newNode, referenceNode) as T
    }
    // The reference node is no longer a direct child. Use the translator's
    // wrapper that holds it, or put the new node at the end.
    let anchor: Node | null = referenceNode
    while (anchor && anchor.parentNode !== this) {
      anchor = anchor.parentNode
    }
    return originalInsertBefore.call(this, newNode, anchor) as T
  }
}
