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

export class DropdownSearchOverlayHarness extends ComponentHarness {
  public static hostSelector = 'app-dropdown-search-overlay';

  private getOptionElements = this.locatorForAll(
    '.portal-dropdown-search-overlay__option:not(.portal-dropdown-search-overlay__option--disabled)',
  );

  /** Returns the label text of each selectable option. */
  public async getOptionLabels(): Promise<string[]> {
    const options = await this.getOptionElements();
    return Promise.all(options.map(opt => opt.text()));
  }

  /** Clicks the option at the given index (0-based). */
  public async selectOptionByIndex(index: number): Promise<void> {
    const options = await this.getOptionElements();
    if (options[index]) {
      await options[index].click();
    }
  }

  /** Clicks the option whose label contains the given text. */
  public async selectOptionByLabel(label: string): Promise<void> {
    const options = await this.getOptionElements();
    for (const opt of options) {
      const text = await opt.text();
      if (text.includes(label)) {
        await opt.click();
        return;
      }
    }
  }

  /** Clicks options for each label in the list (for multi-select). */
  public async selectOptionsByLabels(labels: string[]): Promise<void> {
    for (const label of labels) {
      await this.selectOptionByLabel(label);
    }
  }
}
