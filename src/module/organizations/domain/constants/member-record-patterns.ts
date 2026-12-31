export const MEMBER_NAME_PATTERN = /^[^\x00]+$/u;

// Accept formatted numbers without selecting a country or rewriting the number.
export const MEMBER_PHONE_PATTERN = /^\+?(?=(?:[^0-9]*[0-9]){7,15}[^0-9]*$)(?:[0-9 ()-]|\.)+$/u;
