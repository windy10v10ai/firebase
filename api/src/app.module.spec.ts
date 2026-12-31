import { AdminController } from './admin/admin.controller';
import { AppModule, ClientAppModule } from './app.module';
import { collectControllers } from './util/testing/collect-controllers';

describe('AppModule split', () => {
  it('keeps admin routes out of the public client function', () => {
    expect(collectControllers(ClientAppModule).has(AdminController)).toBe(false);
    expect(collectControllers(AppModule).has(AdminController)).toBe(true);
  });
});
