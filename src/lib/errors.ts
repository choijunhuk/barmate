// 메시지를 사용자 화면에 그대로 보여줘도 되는 오류의 기반 클래스 (aiErrorView가 이 문구만 통과시킨다)
export class UserFacingError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UserFacingError'
  }
}
