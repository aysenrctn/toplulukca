import { AppException } from '../../common/errors/app.exception.js';
import { matchAnswers } from './memberships.service.js';

const QUESTIONS = [
  { id: 'q-1', text: 'Birinci soru' },
  { id: 'q-2', text: 'İkinci soru' },
];

describe('matchAnswers', () => {
  it('cevapları soru sırasına dizer ve sorunun metnini ekler', () => {
    const result = matchAnswers(QUESTIONS, [
      { questionId: 'q-2', answer: 'iki' },
      { questionId: 'q-1', answer: 'bir' },
    ]);

    expect(result).toEqual([
      { questionId: 'q-1', question: 'Birinci soru', answer: 'bir' },
      { questionId: 'q-2', question: 'İkinci soru', answer: 'iki' },
    ]);
  });

  it('soru yokken boş cevap listesini kabul eder', () => {
    expect(matchAnswers([], [])).toEqual([]);
  });

  it.each([
    ['eksik cevap', [{ questionId: 'q-1', answer: 'bir' }]],
    [
      'yinelenen soru',
      [
        { questionId: 'q-1', answer: 'bir' },
        { questionId: 'q-1', answer: 'yine bir' },
      ],
    ],
    [
      'listede olmayan soru',
      [
        { questionId: 'q-1', answer: 'bir' },
        { questionId: 'q-9', answer: 'dokuz' },
      ],
    ],
  ])('%s için doğrulama hatası fırlatır', (_name, answers) => {
    const act = () => matchAnswers(QUESTIONS, answers);

    expect(act).toThrow(AppException);
    try {
      act();
    } catch (error) {
      expect((error as AppException).toBody()).toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        details: [{ field: 'answers' }],
      });
    }
  });

  it('sorusu olmayan topluluğa cevap gönderilirse hata fırlatır', () => {
    expect(() =>
      matchAnswers([], [{ questionId: 'q-1', answer: 'bir' }]),
    ).toThrow('Gönderilen bilgiler geçersiz.');
  });
});
