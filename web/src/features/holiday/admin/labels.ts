/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import type {
  HolidayAmount,
  HolidayArea,
  HolidayPart,
  HolidayThemeId,
} from '../types'

/** Translation keys; every new one also belongs in `i18n/static-keys.ts`. */
export const HOLIDAY_THEME_LABELS: Record<HolidayThemeId, string> = {
  christmas: 'Christmas',
  newyear: "New Year's Day",
  lunar: 'Lunar New Year',
  valentine: "Valentine's Day",
  eid: 'Eid al-Fitr',
  easter: 'Easter',
  midautumn: 'Mid-Autumn Festival',
  halloween: 'Halloween',
  diwali: 'Diwali',
  thanksgiving: 'Thanksgiving',
  lantern: 'Lantern Festival',
  womensday: "International Women's Day",
  stpatrick: "St. Patrick's Day",
  nowruz: 'Nowruz',
  holi: 'Holi',
  earthday: 'Earth Day',
  labourday: 'Labour Day',
  mothersday: "Mother's Day",
  childrensday: "Children's Day",
  dragonboat: 'Dragon Boat Festival',
  fathersday: "Father's Day",
  solstice: 'June solstice',
  tanabata: 'Tanabata',
  qixi: 'Qixi Festival',
  teachersday: "World Teachers' Day",
  dayofdead: 'Day of the Dead',
}

export const HOLIDAY_RULE_LABELS: Record<HolidayThemeId, string> = {
  christmas: 'December 1 to 26',
  newyear: 'December 27 to January 3',
  lunar: '7 days before Lunar New Year until the Lantern Festival',
  valentine: 'February 12 to 14',
  eid: 'Eid al-Fitr and the 3 days after it',
  easter: 'The 6 days before Easter Sunday and the day itself',
  midautumn: '5 days before the festival until 1 day after it',
  halloween: 'October 24 to 31',
  diwali: '2 days before the festival until 1 day after it',
  thanksgiving: 'The week of Thanksgiving, Monday to Sunday',
  lantern: 'The day before the festival and the day itself',
  womensday: 'March 7 to 8',
  stpatrick: 'March 16 to 17',
  nowruz: 'March 20 to 21',
  holi: 'The day before the festival and the day itself',
  earthday: 'April 20 to 22',
  labourday: 'May 1',
  mothersday: 'The second Sunday of May and the 2 days before it',
  childrensday: 'May 31 to June 1',
  dragonboat: 'The 2 days before the festival and the day itself',
  fathersday: 'The third Sunday of June and the 2 days before it',
  solstice: 'June 21',
  tanabata: 'July 6 to 7',
  qixi: 'The day before the festival and the day itself',
  teachersday: 'October 5',
  dayofdead: 'November 1 to 2',
}

export const HOLIDAY_AMOUNT_LABELS: Record<HolidayAmount, string> = {
  few: 'Little',
  normal: 'Medium',
  many: 'A lot',
}

export const HOLIDAY_PART_LABELS: Record<HolidayPart, string> = {
  fall: 'Falling behind the page',
  pile: 'Gathering on headings, buttons and boxes',
  corner: 'Drawings in the corners of boxes',
}

export const HOLIDAY_AREA_LABELS: Record<HolidayArea, string> = {
  public: 'Public pages',
  auth: 'Sign-in and sign-up',
  console: 'User console',
  admin: 'Admin pages',
}

export const STANDARD_STYLE_LABEL = 'Standard style'

export function getStyleLabel(theme: HolidayThemeId | '' | null): string {
  return theme ? HOLIDAY_THEME_LABELS[theme] : STANDARD_STYLE_LABEL
}
