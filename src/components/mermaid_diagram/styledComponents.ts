import styled from "styled-components";

export const Figure = styled.figure`
  margin: ${({ theme }) => theme.space(4)} 0;
  text-align: center;
  svg {
    max-width: 100%;
    height: auto;
  }
`;

export const ErrorText = styled.p`
  color: ${({ theme }) => theme.colors.danger};
  font-family: ${({ theme }) => theme.fonts.ui};
  font-size: 13px;
  text-align: left;
`;

export const Source = styled.pre`
  text-align: left;
  background: ${({ theme }) => theme.colors.codeBackground};
  padding: ${({ theme }) => theme.space(3)};
  border-radius: ${({ theme }) => theme.radius};
  font-family: ${({ theme }) => theme.fonts.mono};
  font-size: 13px;
  overflow-x: auto;
`;
