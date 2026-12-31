type ModuleRef = { module?: unknown } | (abstract new (...args: never[]) => unknown);

/** 递归收集模块及其 imports 注册的全部控制器 */
export function collectControllers(root: ModuleRef): Set<unknown> {
  const controllers = new Set<unknown>();
  const seen = new Set<unknown>();
  const visit = (ref: ModuleRef) => {
    const dynamic = typeof ref === 'object' ? ref : undefined;
    const target = dynamic?.module ?? ref;
    if (!target || seen.has(target)) return;
    seen.add(target);
    const imports: ModuleRef[] = [
      ...(Reflect.getMetadata('imports', target) ?? []),
      ...((dynamic as { imports?: ModuleRef[] })?.imports ?? []),
    ];
    for (const c of Reflect.getMetadata('controllers', target) ?? []) {
      controllers.add(c);
    }
    imports.forEach(visit);
  };
  visit(root);
  return controllers;
}
