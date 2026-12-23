/** A name shared by one item's drawing across pages, so it travels from one to the other. */
export const travels = (id: string) => ({ viewTransitionName: `art-${id.replace(/[^\w-]/g, '_')}` })
