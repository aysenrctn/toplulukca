import { IsBoolean, ValidateIf } from 'class-validator';

/** `true` geldi, `false` gelmedi, `null` işareti kaldırır. Alan zorunludur. */
export class MarkAttendanceDto {
  @ValidateIf((dto: MarkAttendanceDto) => dto.attended !== null)
  @IsBoolean({ message: 'Katılım true, false ya da null olmalı.' })
  attended: boolean | null;
}
