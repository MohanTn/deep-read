import styled from "styled-components";

export const Wrapper = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  gap: 6px;
`;

/** Floating menu, like the md-mermaid-view-app popovers: raised, 1px border, 4px corners, soft drop shadow. */
export const Menu = styled.div`
  position: absolute;
  top: calc(100% + 4px);
  right: 0;
  z-index: 25;
  width: 250px;
  padding: 4px;
  background: ${({ theme }) => theme.colors.raisedBg};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radiusPop};
  box-shadow: ${({ theme }) => theme.popShadow};
`;

export const MenuItem = styled.button.attrs({ type: "button" })`
  display: block;
  width: 100%;
  padding: 5px 8px;
  border: 0;
  border-radius: ${({ theme }) => theme.radius};
  background: none;
  font-size: 12px;
  text-align: left;
  &:hover {
    background: ${({ theme }) => theme.colors.raisedHover};
  }
`;

export const Divider = styled.hr`
  margin: 4px 0;
  border: 0;
  border-top: 1px solid ${({ theme }) => theme.colors.borderSoft};
`;

export const Status = styled.span`
  color: ${({ theme }) => theme.colors.textFaintest};
  font-size: 12px;
`;
