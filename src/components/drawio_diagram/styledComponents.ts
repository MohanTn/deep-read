import styled from "styled-components";

export const Frame = styled.iframe`
  width: 100%;
  height: 420px;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius};
  margin: ${({ theme }) => theme.space(4)} 0;
  background: ${({ theme }) => theme.colors.surface};
`;

export const FullFrame = styled.iframe`
  flex: 1;
  border: 0;
  background: ${({ theme }) => theme.colors.surface};
`;
