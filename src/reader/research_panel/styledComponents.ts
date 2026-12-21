import styled from "styled-components";

export const Log = styled.pre`
  margin: 0 0 ${({ theme }) => theme.space(4)};
  max-height: 220px;
  overflow-y: auto;
  padding: ${({ theme }) => theme.space(3)};
  background: ${({ theme }) => theme.colors.codeBackground};
  border-radius: ${({ theme }) => theme.radius};
  font-family: ${({ theme }) => theme.fonts.mono};
  font-size: 12px;
  line-height: 1.5;
  white-space: pre-wrap;
  color: ${({ theme }) => theme.colors.muted};
`;

export const SubHeading = styled.h3`
  margin: ${({ theme }) => theme.space(4)} 0 ${({ theme }) => theme.space(2)};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.muted};
`;
