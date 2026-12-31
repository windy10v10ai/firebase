import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';

import { AppModule } from '../../src/app.module';
import { AppGlobalSettings } from '../../src/util/settings';

import { createIdTokenForSteamId } from './util-auth';

export async function initTest(): Promise<INestApplication> {
  const moduleFixture: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleFixture.createNestApplication();
  AppGlobalSettings(app);
  return await app.init();
}

export function getLocalApiKey(): string {
  return process.env.LOCAL_APIKEY_A ?? 'local-apikey-a';
}

export function getLauncherApiKey(): string {
  return process.env.LAUNCHER_APIKEY ?? 'launcher-apikey';
}

export function get(app: INestApplication, url: string, query: object = {}): request.Test {
  const headers = {
    'x-api-key': getLocalApiKey(),
    'x-country-code': 'CN',
  };
  return request(app.getHttpServer()).get(url).query(query).set(headers);
}

export function post(app: INestApplication, url: string, body: object): request.Test {
  const headers = {
    'x-api-key': getLocalApiKey(),
  };
  return request(app.getHttpServer()).post(url).send(body).set(headers);
}

export function put(app: INestApplication, url: string, body: object): request.Test {
  const headers = {
    'x-api-key': getLocalApiKey(),
  };
  return request(app.getHttpServer()).put(url).send(body).set(headers);
}

export function patch(app: INestApplication, url: string, body: object): request.Test {
  const headers = {
    'x-api-key': getLocalApiKey(),
  };
  return request(app.getHttpServer()).patch(url).send(body).set(headers);
}

export function del(app: INestApplication, url: string, query: object = {}): request.Test {
  const headers = {
    'x-api-key': getLocalApiKey(),
  };
  return request(app.getHttpServer()).delete(url).query(query).set(headers);
}

async function webHeaders(steamId: number): Promise<{ Authorization: string }> {
  return { Authorization: `Bearer ${await createIdTokenForSteamId(steamId)}` };
}

export async function webGet(
  app: INestApplication,
  steamId: number,
  url: string,
  query: object = {},
): Promise<request.Response> {
  const headers = await webHeaders(steamId);
  return request(app.getHttpServer()).get(url).query(query).set(headers);
}

export async function webPut(
  app: INestApplication,
  steamId: number,
  url: string,
  body: object,
): Promise<request.Response> {
  const headers = await webHeaders(steamId);
  return request(app.getHttpServer()).put(url).send(body).set(headers);
}

export async function webDel(
  app: INestApplication,
  steamId: number,
  url: string,
  query: object = {},
): Promise<request.Response> {
  const headers = await webHeaders(steamId);
  return request(app.getHttpServer()).delete(url).query(query).set(headers);
}

export function mockDate(date: string): void {
  const fackTimer = getFakeTimer();
  fackTimer.setSystemTime(new Date(date));
}

export function restoreDate(): void {
  jest.useRealTimers();
}

function getFakeTimer(): typeof jest {
  return jest.useFakeTimers({
    doNotFake: [
      'nextTick',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
    ],
  });
}
