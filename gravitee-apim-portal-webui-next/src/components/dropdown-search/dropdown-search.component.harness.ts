/*
 * Copyright (C) 2026 The Gravitee team (http://gravitee.io)
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *         http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
import { ComponentHarness } from '@angular/cdk/testing';

export class DropdownSearchComponentHarness extends ComponentHarness {
  public static hostSelector = 'app-dropdown-search';

  private getTrigger = this.locatorFor('.portal-dropdown-search__trigger');

  /** Opens the dropdown by clicking the trigger. */
  public async open(): Promise<void> {
    const trigger = await this.getTrigger();
    await trigger.click();
  }

  /** Returns the trigger button text (label + selected count). */
  public async getTriggerText(): Promise<string> {
    const trigger = await this.getTrigger();
    return trigger.text();
  }
}
