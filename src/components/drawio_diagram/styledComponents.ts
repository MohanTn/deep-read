import styled from "styled-components";

export const Frame = styled.iframe`
  display: block;
  width: 100%;
  height: 420px;
  border: 0;
  background: ${({ theme }) => theme.colors.raisedBg};
`;

export const FullFrame = styled.iframe`
  flex: 1;
  border: 0;
  background: ${({ theme }) => theme.colors.raisedBg};
`;
