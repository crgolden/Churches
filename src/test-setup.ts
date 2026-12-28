import { getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { ɵresolveComponentResources as resolveComponentResources } from '@angular/core';
import { resolve } from 'node:path';
import { readComponentResources } from './test-setup-resources.io';

const SOURCE_FOLDER = 'src';

const resourceMap = readComponentResources(resolve(process.cwd(), SOURCE_FOLDER));

const resourceResolver = (url: string): Promise<{ text(): Promise<string> }> => {
  const filename = url.split('/').pop()?.split('\\').pop() ?? url;
  const content = resourceMap.get(filename);
  if (content === undefined) {
    throw new Error(
      `No file named '${filename}' exists under src/, so the component under test would render empty and assert nothing.`,
    );
  }

  return Promise.resolve({ text: () => Promise.resolve(content) });
};

getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());

beforeEach(async () => {
  await resolveComponentResources(resourceResolver);
});
