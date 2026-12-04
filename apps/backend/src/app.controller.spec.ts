import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should return "Hello World!"', () => {
      expect(appController.getHello()).toBe('Hello World!');
    });
  });

  describe('health', () => {
    it('should return application health status', () => {
      const result = appController.getHealth();

      expect(result.status).toBe('ok');
      expect(result.application).toBe('YUI DataFlow');
      expect(result.version).toBe('1.0.0');
    });

    it('should return a valid ISO timestamp', () => {
      const result = appController.getHealth();

      expect(new Date(result.timestamp).toISOString()).toBe(result.timestamp);
    });
  });
});
