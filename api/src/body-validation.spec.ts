import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { getMetadataStorage } from 'class-validator';

import { AppModule } from './app.module';
import { collectControllers } from './util/testing/collect-controllers';

const ROUTE_ARGS_METADATA = '__routeArguments__';

/** 只存界面偏好，不影响积分与养成，允许不写校验规则 */
const EXEMPT_DTOS = ['UpdatePlayerSettingDto'];

type Constructor = new (...args: never[]) => unknown;

/** 控制器里用类声明类型的请求体；声明成 interface 或 unknown 的运行时是 Object，不在此列 */
function collectBodyClasses(controller: Constructor): Constructor[] {
  const methods = Object.getOwnPropertyNames(controller.prototype);
  return methods.flatMap((method) => {
    const args: Record<string, { index: number }> =
      Reflect.getMetadata(ROUTE_ARGS_METADATA, controller, method) ?? {};
    const types: Constructor[] =
      Reflect.getMetadata('design:paramtypes', controller.prototype, method) ?? [];
    return Object.entries(args)
      .filter(([key]) => key.startsWith(`${RouteParamtypes.BODY}:`))
      .map(([, { index }]) => types[index])
      .filter((type) => type && ![Object, String, Number, Boolean, Array].includes(type as never));
  });
}

describe('请求体校验', () => {
  const bodyClasses = [
    ...new Set([...collectControllers(AppModule)].flatMap((c) => collectBodyClasses(c as never))),
  ];

  it('能从控制器收集到请求体类型', () => {
    expect(bodyClasses.map((c) => c.name)).toContain('UpgradePlayerPropertyDto');
  });

  it('每个请求体类型都写了校验规则', () => {
    const missing = bodyClasses
      .filter((c) => !EXEMPT_DTOS.includes(c.name))
      .filter(
        (c) => getMetadataStorage().getTargetValidationMetadatas(c, '', false, false).length === 0,
      )
      .map((c) => c.name);

    expect(missing).toEqual([]);
  });
});
